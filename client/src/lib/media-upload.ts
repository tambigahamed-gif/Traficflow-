import { Upload as TusUpload } from "tus-js-client";
import { supabase, supabaseApiKey, supabaseProjectUrl } from "@/lib/supabase";

export const MAX_MEDIA_FILE_BYTES = 100 * 1024 * 1024;
export const MEDIA_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"] as const;

export function validateMediaFile(file: Pick<File, "size" | "type">): string | null {
  if (file.size <= 0) return "Le fichier est vide.";
  if (file.size > MAX_MEDIA_FILE_BYTES) return "La taille maximale par fichier est de 100 Mo.";
  if (!MEDIA_MIME_TYPES.includes(file.type as (typeof MEDIA_MIME_TYPES)[number])) return "Formats acceptés : JPG, PNG, WebP, MP4 ou WebM.";
  return null;
}

function fingerprintKey(workspaceId: string, userId: string, file: File) {
  return `trafficflow-upload:${workspaceId}:${userId}:${file.name}:${file.size}:${file.lastModified}`;
}

export async function uploadMediaResumable(
  file: File,
  workspaceId: string,
  userId: string,
  onProgress: (percentage: number) => void,
): Promise<string> {
  const validation = validateMediaFile(file);
  if (validation) throw new Error(validation);

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error("Votre session a expiré. Reconnectez-vous avant d’importer un média.");

  const key = fingerprintKey(workspaceId, userId, file);
  const storage = window.localStorage;
  const objectPath = storage.getItem(key) ?? `${workspaceId}/${crypto.randomUUID()}/${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  storage.setItem(key, objectPath);

  const uploadUrl = `${supabaseProjectUrl.replace(/\/$/, "")}/storage/v1/upload/resumable`;
  return new Promise<string>((resolve, reject) => {
    const upload = new TusUpload(file, {
      endpoint: uploadUrl,
      chunkSize: 6 * 1024 * 1024,
      retryDelays: [0, 1000, 3000, 5000, 10000],
      headers: {
        apikey: supabaseApiKey,
        Authorization: `Bearer ${accessToken}`,
        "x-upsert": "false",
      },
      metadata: {
        bucketName: "trafficflow-media",
        objectName: objectPath,
        contentType: file.type,
        cacheControl: "3600",
      },
      onError: (uploadError) => reject(uploadError),
      onProgress: (bytesSent, bytesTotal) => onProgress(Math.min(100, Math.round((bytesSent / bytesTotal) * 100))),
      onSuccess: () => {
        storage.removeItem(key);
        onProgress(100);
        resolve(objectPath);
      },
    });

    void upload.findPreviousUploads().then((previous) => {
      const matching = previous.find((item) => item.metadata?.objectName === objectPath);
      if (matching) upload.resumeFromPreviousUpload(matching);
      upload.start();
    }).catch(reject);
  });
}
