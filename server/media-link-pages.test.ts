import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_MEDIA_FILE_BYTES, MEDIA_MIME_TYPES, validateMediaFile } from "../client/src/lib/media-upload";
import { buildLinkPageCopy } from "../client/src/lib/link-page-copy";

const migration = readFileSync(new URL("../supabase/migrations/0023_media_library_link_pages.sql", import.meta.url), "utf8");

describe("upload média", () => {
  it("autorise uniquement les formats média annoncés et limite les fichiers à 100 Mio", () => {
    expect(MAX_MEDIA_FILE_BYTES).toBe(100 * 1024 * 1024);
    expect(MEDIA_MIME_TYPES).toEqual(["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"]);
    expect(validateMediaFile({ size: 1, type: "image/jpeg" })).toBeNull();
    expect(validateMediaFile({ size: MAX_MEDIA_FILE_BYTES, type: "video/mp4" })).toBeNull();
    expect(validateMediaFile({ size: MAX_MEDIA_FILE_BYTES + 1, type: "video/mp4" })).toContain("100 Mo");
    expect(validateMediaFile({ size: 1, type: "application/octet-stream" })).toContain("Formats acceptés");
    expect(validateMediaFile({ size: 0, type: "image/png" })).toContain("vide");
  });
});

describe("migration additive médias et Link Pages", () => {
  it("augmente le plafond par fichier sans rendre le bucket public", () => {
    expect(migration).toContain("file_size_limit=104857600");
    expect(migration).toContain("public=false");
    expect(migration).toContain("video/webm");
    expect(migration).toContain("private.is_public_link_media(name)");
  });
  it("n’expose via Storage anonyme que les objets utilisés sur une Link Page publiée", () => {
    expect(migration).toContain("create policy trafficflow_storage_public_link_media on storage.objects for select to anon");
    expect(migration).toContain("where lp.is_active=true and m.storage_path=p_object_name");
  });
  it("garde une référence de média et refuse sa suppression s’il sert à une publication ou une Link Page", () => {
    expect(migration).toContain("link_page_media_media_idx");
    expect(migration).toContain("media_in_use_by_posts");
    expect(migration).toContain("media_in_use_by_link_page");
    expect(migration).toContain("references public.media(id) on delete restrict");
  });
  it("synchronise les placements de médias avec la page et protège le Workspace", () => {
    expect(migration).toContain("private.sync_link_page_media()");
    expect(migration).toContain("link_page_media_workspace_mismatch");
    expect(migration).toContain("unique(page_id, placement_key)");
  });
  it("verrouille les fonctions avancées selon advanced_analytics du forfait effectif", () => {
    expect(migration).toContain("private.effective_plan(new.workspace_id)");
    expect(migration).toContain("plan_feature_unavailable:link_expiration");
    expect(migration).toContain("plan_feature_unavailable:link_button_analytics");
  });
  it("retire les boutons expirés de la réponse publique et échoue fermé sur une date invalide", () => {
    expect(migration).toContain("private.is_link_expired(item->>'expiresAt')");
    expect(migration).toContain("Invalid expiry values fail closed");
    expect(migration).toContain("jsonb_agg(item order by ordinal)");
  });
});


describe("duplication d’une Link Page du Workspace", () => {
  const page = {
    slug: "ma-page",
    title: "Ma page",
    bio: "Présentation",
    avatar_url: "https://example.test/avatar.png",
    avatar_media_id: 4,
    verified: true,
    online: true,
    theme: { accent: "#735cf0" },
    links: [{ id: "old-link", label: "Site", url: "https://example.test", enabled: true }],
    sections: [{ id: "old-section", type: "image" as const, title: "Visuel", body: "", mediaId: 8, order: 0 }],
    views: 100,
    clicks: 50,
    is_active: true,
  };

  it("génère un slug libre, de nouveaux identifiants, garde le contenu et crée un brouillon sans statistiques", () => {
    let id = 0;
    const copy = buildLinkPageCopy(page, ["ma-page", "ma-page-copie"], () => `new-${++id}`);
    expect(copy.slug).toBe("ma-page-copie-2");
    expect(copy.title).toBe("Ma page (copie)");
    expect(copy.is_active).toBe(false);
    expect(copy.links).toEqual([{ ...page.links[0], id: "new-1" }]);
    expect(copy.sections).toEqual([{ ...page.sections[0], id: "new-2" }]);
    expect(copy.avatar_media_id).toBe(page.avatar_media_id);
    expect(copy).not.toHaveProperty("views");
    expect(copy).not.toHaveProperty("clicks");
  });

  it("ne dépasse pas les contraintes de longueur de titre et de slug", () => {
    const longPage = { ...page, slug: "x".repeat(50), title: "Titre très long ".repeat(8) };
    const copy = buildLinkPageCopy(longPage, [], () => "id");
    expect(copy.title.length).toBeLessThanOrEqual(80);
    expect(copy.slug.length).toBeLessThanOrEqual(50);
    expect(copy.slug).toMatch(/^[a-z0-9][a-z0-9-]{0,49}$/);
  });
});
