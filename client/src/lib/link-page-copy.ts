export type LinkPageCopyLink = {
  id: string;
  label: string;
  url: string;
  enabled: boolean;
  expiresAt?: string | null;
};

export type LinkPageCopySection = {
  id: string;
  type: "text" | "image" | "video";
  title: string;
  body: string;
  mediaId: number | null;
  order: number;
};

export type LinkPageCopySource = {
  slug: string;
  title: string;
  bio: string;
  avatar_url: string | null;
  avatar_media_id?: number | null;
  verified: boolean;
  online: boolean;
  theme: Record<string, string>;
  links: LinkPageCopyLink[];
  sections?: LinkPageCopySection[];
};

export type LinkPageCopyDraft = Omit<LinkPageCopySource, "sections"> & {
  sections: LinkPageCopySection[];
  is_active: false;
};

function slugify(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
}

function uniqueCopySlug(source: Pick<LinkPageCopySource, "slug" | "title">, existingSlugs: Iterable<string>): string {
  const existing = new Set(Array.from(existingSlugs, slug => slug.toLowerCase()));
  const base = slugify(source.slug || source.title) || "link-page";

  for (let sequence = 1; ; sequence += 1) {
    const suffix = sequence === 1 ? "copie" : `copie-${sequence}`;
    const roomForBase = Math.max(1, 49 - suffix.length);
    const candidateBase = base.slice(0, roomForBase).replace(/-+$/g, "") || "p";
    const candidate = `${candidateBase}-${suffix}`;
    if (!existing.has(candidate)) return candidate;
  }
}

export function buildLinkPageCopy(
  source: LinkPageCopySource,
  existingSlugs: Iterable<string>,
  createId: () => string = () => crypto.randomUUID(),
): LinkPageCopyDraft {
  const titleSuffix = " (copie)";
  const maxBaseLength = 80 - titleSuffix.length;
  return {
    slug: uniqueCopySlug(source, existingSlugs),
    title: `${source.title.slice(0, maxBaseLength).trimEnd()}${titleSuffix}`,
    bio: source.bio,
    avatar_url: source.avatar_url,
    avatar_media_id: source.avatar_media_id ?? null,
    verified: source.verified,
    online: source.online,
    is_active: false,
    theme: { ...source.theme },
    links: source.links.map(link => ({ ...link, id: createId() })),
    sections: (source.sections ?? []).map((section, index) => ({
      ...section,
      id: createId(),
      order: Number.isInteger(section.order) ? section.order : index,
    })),
  };
}
