import { ArrowLeft, ArrowRight, BarChart3, Check, ChevronDown, ChevronUp, Copy, ExternalLink, Eye, GripVertical, Image as ImageIcon, Link2, Loader2, Maximize2, Minimize2, Monitor, Pencil, Plus, Redo2, Save, Smartphone, Trash2, Undo2, Users, Video, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Link, useLocation, useRoute } from "wouter";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import BrandMark from "@/components/BrandMark";
import { supabase } from "@/lib/supabase";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { uploadMediaResumable, validateMediaFile } from "@/lib/media-upload";

type LinkItem = { id: string; label: string; url: string; enabled: boolean; expiresAt?: string | null };
type LinkSection = { id: string; type: "text" | "image" | "video"; title: string; body: string; mediaId: number | null; order: number };
type LinkPage = { id: string; workspace_id: string; slug: string; title: string; bio: string; avatar_url: string | null; avatar_media_id?: number | null; verified: boolean; online: boolean; is_active: boolean; theme: Record<string, string>; links: LinkItem[]; sections?: LinkSection[]; views: number; unique_visitors: number; clicks: number; created_at: string };
type MediaItem = { id: number; title: string; media_type: string; storage_path: string | null; source_url: string | null; display_url: string | null; mime_type: string | null; byte_size: number | null; workspace_id: string; created_at: string };
type LinkDraft = { title: string; bio: string; slug: string; avatar_url: string; avatar_media_id: number | null; verified: boolean; online: boolean; is_active: boolean; theme: Record<string, string>; links: LinkItem[]; sections: LinkSection[] };
const defaultTheme = { accent: "#735cf0", background: "#f8f7ff", card: "#ffffff", text: "#24233a" };
const emptyDraft: LinkDraft = { title: "Ma Link Page", bio: "", slug: "", avatar_url: "", avatar_media_id: null, verified: false, online: true, is_active: false, theme: defaultTheme, links: [], sections: [] };
const templates = [
  { id: "studio", name: "Studio", theme: defaultTheme },
  { id: "creator", name: "Créateur", theme: { accent: "#e05e83", background: "#fff5f8", card: "#ffffff", text: "#30232b" } },
  { id: "business", name: "Business", theme: { accent: "#287a72", background: "#f1f8f6", card: "#ffffff", text: "#1d302e" } },
  { id: "night", name: "Nuit", theme: { accent: "#9b8aff", background: "#191827", card: "#29263c", text: "#f6f3ff" } },
];
const client = () => supabase as any;
function visitorId() { const key = "trafficflow-link-visitor"; const current = localStorage.getItem(key); if (current) return current; const created = crypto.randomUUID(); localStorage.setItem(key, created); return created; }
function slugify(value: string) { return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50); }
function dateTimeInputValue(value?: string | null) { if (!value) return ""; const date = new Date(value); return Number.isNaN(date.getTime()) ? "" : new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }

export function PublicLinkPage({ slug }: { slug: string }) {
  const [page, setPage] = useState<LinkPage | null>(null);
  const [mediaUrls, setMediaUrls] = useState<Record<string, { url: string; mediaType: string }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    void (async () => {
      const { data, error: pageError } = await client().rpc("trafficflow_get_public_link_page_v2", { p_slug: slug });
      if (!live) return;
      if (pageError || !data?.[0]) { setError("Cette Link Page est introuvable ou désactivée."); setLoading(false); return; }
      const row = data[0] as LinkPage;
      setPage({ ...row, links: row.links ?? [], sections: row.sections ?? [] });
      void client().rpc("trafficflow_track_link_page_event", { p_page_id: row.id, p_event_type: "view", p_visitor_id: visitorId() });
      const assets = await client().rpc("trafficflow_get_public_link_page_media", { p_page_id: row.id });
      if (!live) return;
      if (!assets.error && assets.data?.length) {
        const paths: string[] = assets.data.map((item: any) => item.storage_path).filter(Boolean);
        const signed = await supabase.storage.from("trafficflow-media").createSignedUrls(paths, 3600);
        if (!live) return;
        if (!signed.error) {
          const urls: Record<string, { url: string; mediaType: string }> = {};
          for (const item of assets.data as any[]) {
            const url = signed.data?.find((candidate: any) => candidate.path === item.storage_path)?.signedUrl;
            if (url) urls[item.placement_key] = { url, mediaType: item.media_type };
          }
          setMediaUrls(urls);
        }
      }
      setLoading(false);
    })().catch(() => { if (live) { setError("Le chargement de cette Link Page a échoué."); setLoading(false); } });
    return () => { live = false; };
  }, [slug]);

  if (loading) return <main className="public-link-shell"><Loader2 className="spin" /></main>;
  if (!page) return <main className="public-link-shell"><div className="public-link-error"><BrandMark large /><h1>Page indisponible</h1><p>{error}</p><Link href="/" className="landing-cta">Découvrir TrafficFlow <ArrowRight size={15} /></Link></div></main>;
  const profileMedia = mediaUrls.profile;
  const now = Date.now();
  return <main className="public-link-shell" style={{ background: page.theme.background, color: page.theme.text }}><div className="public-link-page">
    <div className="public-link-profile">{profileMedia?.url ? <img src={profileMedia.url} alt="" /> : page.avatar_url ? <img src={page.avatar_url} alt="" /> : <span>{page.title.slice(0, 1).toUpperCase()}</span>}<h1>{page.title} {page.verified && <b title="Compte vérifié">✓</b>}</h1><p>{page.bio}</p>{page.online && <small><i /> En ligne</small>}</div>
    <div className="public-link-list">{page.links.filter(link => link.enabled !== false && (!link.expiresAt || new Date(link.expiresAt).getTime() > now)).map(link => <a key={link.id} href={link.url} target="_blank" rel="noreferrer" style={{ background: page.theme.card, color: page.theme.text, borderColor: `${page.theme.accent}35` }} onClick={() => void client().rpc("trafficflow_track_link_page_event", { p_page_id: page.id, p_event_type: "click", p_link_id: link.id, p_visitor_id: visitorId() })}>{link.label}<ArrowRight size={16} /></a>)}</div>
    {(page.sections ?? []).map((section, index) => {
      const asset = mediaUrls[`section:${section.id}`];
      return <section key={section.id} className="public-link-section" style={{ background: page.theme.card, color: page.theme.text }}>
        {section.title && <h2>{section.title}</h2>}
        {section.body && <p>{section.body}</p>}
        {asset?.url && (section.type === "video" ? <video src={asset.url} controls playsInline preload="metadata" aria-label={section.title || `Vidéo ${index + 1}`} /> : <img src={asset.url} alt={section.title || "Visuel"} />)}
      </section>;
    })}
    <footer><BrandMark /> <span>Propulsé par <b>TrafficFlow</b></span></footer>
  </div></main>;
}

export default function LinkPagesPage() {
  const { isAuthenticated, loading: authLoading, user } = useAuth();
  const [, setLocation] = useLocation();
  const [match, params] = useRoute("/link-pages/:id");
  const workspaceQuery = trpc.workspace.list.useQuery(undefined, { enabled: isAuthenticated, retry: false });
  const workspaceIdChoice = typeof window === "undefined" ? "" : localStorage.getItem("trafficflow-workspace") ?? "";
  const workspace = workspaceQuery.data?.find(row => row.workspace_id === workspaceIdChoice) ?? workspaceQuery.data?.[0];
  const workspaceId = workspace?.workspace_id ?? "";
  const planFeatures = trpc.billing.usage.useQuery({ workspaceId }, { enabled: isAuthenticated && Boolean(workspaceId), retry: false });
  const canUseAdvancedFeatures = planFeatures.data?.advanced_analytics === true;
  const [pages, setPages] = useState<LinkPage[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [draft, setDraft] = useState<LinkDraft>({ ...emptyDraft });
  const [editing, setEditing] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadName, setUploadName] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragSectionIndex, setDragSectionIndex] = useState<number | null>(null);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [history, setHistory] = useState<LinkDraft[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const historyReady = useRef(false);
  const autoSaveTimer = useRef<number | null>(null);
  const skipAutoSave = useRef(false);
  const [newLink, setNewLink] = useState({ label: "", url: "" });
  const [sectionDraft, setSectionDraft] = useState({ title: "", body: "" });
  const [mediaPicker, setMediaPicker] = useState<{ target: "profile" | "section"; sectionId?: string } | null>(null);
  const [activeTab, setActiveTab] = useState<"identity" | "design" | "content" | "publish" | "stats">("identity");
  const [previewMode, setPreviewMode] = useState<"mobile" | "desktop">("mobile");
  const [clickStats, setClickStats] = useState<Record<string, number>>({});
  const publicUrl = useMemo(() => draft.slug ? `${window.location.origin}/p/${slugify(draft.slug)}` : "", [draft.slug]);
  const selectedProfileMedia = media.find(item => item.id === draft.avatar_media_id);

  const updateDraft = useCallback((updater: LinkDraft | ((value: LinkDraft) => LinkDraft)) => {
    setDraft(current => {
      const next = typeof updater === "function" ? updater(current) : updater;
      if (historyReady.current) {
        setHistory(previous => [...previous.slice(0, historyIndex + 1), next].slice(-30));
        setHistoryIndex(previous => Math.min(previous + 1, 29));
      }
      return next;
    });
  }, [historyIndex]);

  function resetDraftHistory(value: LinkDraft) {
    historyReady.current = false;
    setDraft(value);
    setHistory([value]);
    setHistoryIndex(0);
    window.setTimeout(() => { historyReady.current = true; }, 0);
  }

  function undoDraft() {
    if (historyIndex <= 0) return;
    const nextIndex = historyIndex - 1;
    historyReady.current = false;
    setHistoryIndex(nextIndex);
    setDraft(history[nextIndex]);
    window.setTimeout(() => { historyReady.current = true; }, 0);
  }

  function redoDraft() {
    if (historyIndex >= history.length - 1) return;
    const nextIndex = historyIndex + 1;
    historyReady.current = false;
    setHistoryIndex(nextIndex);
    setDraft(history[nextIndex]);
    window.setTimeout(() => { historyReady.current = true; }, 0);
  }

  const loadPages = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    const { data, error } = await client().from("link_pages").select("*").eq("workspace_id", workspaceId).order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    else setPages((data ?? []).map((row: any) => ({ ...row, links: row.links ?? [], sections: row.sections ?? [] })));
    setLoading(false);
  }, [workspaceId]);

  const loadMedia = useCallback(async () => {
    if (!workspaceId) return;
    setLoadingMedia(true);
    const { data, error } = await client().from("media").select("*").eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(500);
    if (error) { toast.error(`Bibliothèque indisponible : ${error.message}`); setLoadingMedia(false); return; }
    const rows = (data ?? []) as MediaItem[];
    const paths = rows.filter(row => row.storage_path).map(row => row.storage_path!);
    const signed = paths.length ? await supabase.storage.from("trafficflow-media").createSignedUrls(paths, 3600) : { data: [], error: null };
    const urlByPath = new Map((signed.data ?? []).map((row: any) => [row.path, row.signedUrl]));
    setMedia(rows.map(row => ({ ...row, display_url: row.storage_path ? urlByPath.get(row.storage_path) ?? null : row.source_url })));
    setLoadingMedia(false);
  }, [workspaceId]);

  useEffect(() => { void loadPages(); void loadMedia(); }, [loadPages, loadMedia]);
  useEffect(() => { if (!authLoading && !isAuthenticated) setLocation("/login"); }, [authLoading, isAuthenticated, setLocation]);
  useEffect(() => {
    if (!match || !params?.id || !pages.length) return;
    const found = pages.find(page => page.id === params.id);
    if (found) {
      setEditing(found.id);
      resetDraftHistory({ title: found.title, bio: found.bio, slug: found.slug, avatar_url: found.avatar_url ?? "", avatar_media_id: found.avatar_media_id ?? null, verified: found.verified, online: found.online, is_active: found.is_active, theme: found.theme ?? defaultTheme, links: found.links, sections: found.sections ?? [] });
    }
  }, [match, params?.id, pages]);
  useEffect(() => {
    const current = pages.find(page => page.id === editing);
    if (!current) { setClickStats({}); return; }
    void client().rpc("trafficflow_get_link_page_link_stats", { p_page_id: current.id }).then(({ data, error }: any) => {
      if (error) { setClickStats({}); return; }
      setClickStats(Object.fromEntries((data ?? []).map((row: any) => [row.link_id, Number(row.clicks)])));
    });
  }, [editing, pages]);

  if (authLoading) return <main className="tf-loading"><Loader2 className="spin" /> Chargement…</main>;
  if (!isAuthenticated) return <main className="tf-loading"><Loader2 className="spin" /> Redirection vers la connexion…</main>;
  if (!workspace) return <main className="tf-loading">Configuration requise : créez d’abord un Workspace.</main>;

  function startCreate() { setEditing(null); resetDraftHistory({ ...emptyDraft, theme: { ...defaultTheme }, links: [], sections: [] }); setNewLink({ label: "", url: "" }); setActiveTab("identity"); setLocation("/link-pages"); }
  function editPage(page: LinkPage) { setEditing(page.id); resetDraftHistory({ title: page.title, bio: page.bio, slug: page.slug, avatar_url: page.avatar_url ?? "", avatar_media_id: page.avatar_media_id ?? null, verified: page.verified, online: page.online, is_active: page.is_active, theme: page.theme ?? defaultTheme, links: page.links, sections: page.sections ?? [] }); setActiveTab("identity"); setLocation(`/link-pages/${page.id}`); }
  function addLink() {
    if (!newLink.label.trim() || !/^https?:\/\//i.test(newLink.url.trim())) { toast.error("Ajoutez un titre et une URL http(s) valide."); return; }
    updateDraft(value => ({ ...value, links: [...value.links, { id: crypto.randomUUID(), label: newLink.label.trim(), url: newLink.url.trim(), enabled: true }] }));
    setNewLink({ label: "", url: "" });
  }
  function duplicateLink(link: LinkItem) {
    const copy = { ...link, id: crypto.randomUUID(), label: `${link.label || "Lien"} (copie)` };
    updateDraft(value => {
      const index = value.links.findIndex(item => item.id === link.id);
      const links = [...value.links];
      links.splice(index < 0 ? links.length : index + 1, 0, copy);
      return { ...value, links };
    });
    toast.success("Lien dupliqué");
  }
  function removeLink(link: LinkItem) {
    if (!window.confirm(`Supprimer le lien « ${link.label || "sans titre"} » ?`)) return;
    updateDraft(value => ({ ...value, links: value.links.filter(item => item.id !== link.id) }));
  }
  function movePreviewLink(index: number, targetIndex: number) {
    if (index === targetIndex || targetIndex < 0 || targetIndex >= draft.links.length) return;
    const links = [...draft.links];
    const [moving] = links.splice(index, 1);
    links.splice(targetIndex, 0, moving);
    updateDraft({ ...draft, links });
  }
  function movePreviewSection(index: number, targetIndex: number) {
    if (index === targetIndex || targetIndex < 0 || targetIndex >= draft.sections.length) return;
    const sections = [...draft.sections];
    const [moving] = sections.splice(index, 1);
    sections.splice(targetIndex, 0, moving);
    updateDraft({ ...draft, sections: sections.map((value, order) => ({ ...value, order })) });
  }
  function moveLink(index: number, direction: -1 | 1) {
    const target = index + direction; if (target < 0 || target >= draft.links.length) return;
    const links = [...draft.links]; [links[index], links[target]] = [links[target], links[index]]; updateDraft({ ...draft, links });
  }
  function addSection(type: LinkSection["type"]) {
    if (type === "text" && !sectionDraft.title.trim() && !sectionDraft.body.trim()) { toast.error("Ajoutez un titre ou un texte avant la section."); return; }
    const section: LinkSection = { id: crypto.randomUUID(), type, title: sectionDraft.title.trim(), body: sectionDraft.body.trim(), mediaId: null, order: draft.sections.length };
    updateDraft(value => ({ ...value, sections: [...value.sections, section] })); setSectionDraft({ title: "", body: "" });
  }
  function moveSection(index: number, direction: -1 | 1) {
    const target = index + direction; if (target < 0 || target >= draft.sections.length) return;
    const sections = [...draft.sections]; [sections[index], sections[target]] = [sections[target], sections[index]];
    updateDraft({ ...draft, sections: sections.map((item, order) => ({ ...item, order })) });
  }
  function chooseMedia(item: MediaItem) {
    if (!mediaPicker) return;
    if (mediaPicker.target === "profile") {
      if (item.media_type !== "image") { toast.error("La photo de profil doit être une image."); return; }
      updateDraft(value => ({ ...value, avatar_media_id: item.id, avatar_url: "" }));
    } else if (mediaPicker.sectionId) {
      updateDraft(value => ({ ...value, sections: value.sections.map(section => section.id === mediaPicker.sectionId ? { ...section, mediaId: item.id, type: item.media_type === "video" ? "video" : "image" } : section) }));
    }
    setMediaPicker(null);
  }
  async function importMedia(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file || !workspaceId || !user) return;
    const validation = validateMediaFile(file);
    if (validation) { toast.error(validation); input.value = ""; return; }
    setUploading(true); setUploadProgress(0); setUploadName(file.name);
    let path: string | null = null;
    try {
      path = await uploadMediaResumable(file, workspaceId, user.id, setUploadProgress);
      const { data, error } = await supabase.from("media").insert({ workspace_id: workspaceId, title: file.name.replace(/\.[^.]+$/, "").slice(0, 240), media_type: file.type.startsWith("video/") ? "video" : "image", storage_path: path, byte_size: file.size, mime_type: file.type, original_name: file.name.slice(0, 240), created_by: user.id }).select("*").single();
      if (error) { await supabase.storage.from("trafficflow-media").remove([path]); throw error; }
      const { data: signed } = await supabase.storage.from("trafficflow-media").createSignedUrl(path, 3600);
      const item: MediaItem = { ...data, display_url: signed?.signedUrl ?? null };
      setMedia(current => [item, ...current]);
      if (mediaPicker?.target === "profile" && item.media_type === "image") { updateDraft(value => ({ ...value, avatar_media_id: item.id, avatar_url: "" })); setMediaPicker(null); }
      else if (mediaPicker?.target === "section" && mediaPicker.sectionId) {
        const targetId = mediaPicker.sectionId;
        updateDraft(value => ({ ...value, sections: value.sections.map(section => section.id === targetId ? { ...section, mediaId: item.id, type: item.media_type === "video" ? "video" : "image" } : section) })); setMediaPicker(null);
      }
      toast.success("Média ajouté à la Bibliothèque et prêt à être réutilisé");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Échec de l’import média."); }
    finally { setUploading(false); setUploadProgress(0); setUploadName(""); input.value = ""; }
  }
  async function savePage(publish: boolean, silent = false) {
    const slug = slugify(draft.slug || draft.title);
    if (!slug) { toast.error("Choisissez un slug public."); return; }
    if (!draft.title.trim()) { toast.error("Le nom de la page est obligatoire."); setActiveTab("identity"); return; }
    const missingMedia = draft.sections.some(section => section.type !== "text" && section.mediaId === null);
    if (missingMedia) { toast.error("Sélectionnez un média pour chaque section image ou vidéo."); setActiveTab("content"); return; }
    setSaving(true);
    const payload = { workspace_id: workspaceId, slug, title: draft.title.trim(), bio: draft.bio.trim(), avatar_url: draft.avatar_url.trim() || null, avatar_media_id: draft.avatar_media_id, verified: draft.verified, online: draft.online, is_active: publish, theme: draft.theme, links: draft.links, sections: draft.sections };
    const result = editing
      ? await client().from("link_pages").update(payload).eq("id", editing).eq("workspace_id", workspaceId).select().single()
      : await client().from("link_pages").insert(payload).select().single();
    if (result.error) toast.error(result.error.message.includes("duplicate") ? "Ce slug est déjà utilisé." : result.error.message.includes("plan_limit") ? "La limite de Link Pages de votre forfait est atteinte." : result.error.message);
    else {
      const saved = result.data as LinkPage;
      setEditing(saved.id);
      setLocation(`/link-pages/${saved.id}`);
      updateDraft(value => ({ ...value, slug, is_active: publish }));
      if (!silent) toast.success(publish ? "Link Page publiée" : "Brouillon enregistré");
      await loadPages();
    }
    setSaving(false);
  }
  useEffect(() => {
    if (!editing || !historyReady.current) return;
    if (skipAutoSave.current) { skipAutoSave.current = false; return; }
    if (autoSaveTimer.current !== null) window.clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = window.setTimeout(() => {
      skipAutoSave.current = true;
      void savePage(Boolean(draft.is_active), true);
    }, 900);
    return () => { if (autoSaveTimer.current !== null) window.clearTimeout(autoSaveTimer.current); };
  }, [draft, editing]);
  async function deletePage(id: string) {
    if (!window.confirm("Supprimer cette Link Page et ses analytics ?")) return;
    const { error } = await client().from("link_pages").delete().eq("id", id).eq("workspace_id", workspaceId);
    if (error) toast.error(error.message);
    else { toast.success("Link Page supprimée"); if (editing === id) startCreate(); await loadPages(); }
  }
  async function togglePage(page: LinkPage) {
    const { error } = await client().from("link_pages").update({ is_active: !page.is_active }).eq("id", page.id).eq("workspace_id", workspaceId);
    if (error) toast.error(error.message); else { toast.success(page.is_active ? "Link Page dépubliée" : "Link Page publiée"); await loadPages(); }
  }
  const current = editing ? pages.find(page => page.id === editing) : null;
  const assetById = new Map(media.map(item => [item.id, item]));
  const setThemeColor = (key: string, color: string) => updateDraft(value => ({ ...value, theme: { ...value.theme, [key]: color } }));
  const linkExpired = (link: LinkItem) => Boolean(link.expiresAt && new Date(link.expiresAt).getTime() <= Date.now());

  return <main className="link-pages-app"><header className="link-pages-header"><Link href="/dashboard" className="landing-brand"><BrandMark /><span>Traffic<span>Flow</span></span></Link><Link href="/dashboard" className="link-pages-back"><ArrowLeft size={15} /> Retour au cockpit</Link></header>
    <div className="link-pages-body"><div className="section-heading"><div><div className="eyebrow">CRÉATION · LINK PAGES</div><h1>Vos Link Pages</h1><p>Construisez une mini-page publique depuis votre Bibliothèque multimédia.</p></div><button className="btn-primary" onClick={startCreate}><Plus size={15} /> Nouvelle Link Page</button></div>
      <div className={`link-pages-layout ${previewExpanded ? "preview-expanded" : ""}`}><aside className="link-pages-list panel"><div className="link-pages-list-head"><b>Pages du Workspace</b><span>{pages.length}</span></div>{loading && <Loader2 className="spin" />}{pages.map(page => <div className={`link-page-list-item ${editing === page.id ? "active" : ""}`} key={page.id}><button className="link-page-row" onClick={() => editPage(page)}><span className="link-page-row-avatar">{page.title.slice(0, 1)}</span><span><b>{page.title}</b><small>/p/{page.slug}</small></span><i className={page.is_active ? "active" : ""} /></button><button className="tf-link-publish-mini" onClick={() => void togglePage(page)}>{page.is_active ? "Dépublier" : "Publier"}</button></div>)}{!pages.length && !loading && <div className="link-pages-empty"><Link2 size={20} /><p>Votre première page vous attend.</p><button className="landing-text-link" onClick={startCreate}>Créer maintenant <ArrowRight size={14} /></button></div>}</aside>
        <section className="link-pages-editor"><div className="panel link-editor-card">
          <div className="link-editor-head"><div><div className="eyebrow">{editing ? current?.is_active ? "PAGE PUBLIÉE" : "BROUILLON" : "NOUVELLE PAGE"}</div><h2>{draft.title || "Ma Link Page"}</h2></div><div className="tf-link-head-actions"><button className="icon-button" onClick={undoDraft} disabled={historyIndex <= 0} aria-label="Annuler" title="Annuler"><Undo2 size={15} /></button><button className="icon-button" onClick={redoDraft} disabled={historyIndex >= history.length - 1} aria-label="Rétablir" title="Rétablir"><Redo2 size={15} /></button>{editing && <button className="icon-button" onClick={() => void deletePage(editing)} aria-label="Supprimer"><Trash2 size={16} /></button>}{publicUrl && draft.is_active && <a href={publicUrl} target="_blank" rel="noreferrer" className="btn-small"><ExternalLink size={13} /> Ouvrir</a>}</div></div>
          <nav className="tf-link-editor-tabs" aria-label="Sections de l’éditeur">{([ ["identity", "Identité"], ["design", "Apparence"], ["content", "Contenu"], ["publish", "Publication"], ["stats", "Statistiques"] ] as const).map(([tab, label]) => <button key={tab} className={activeTab === tab ? "active" : ""} onClick={() => setActiveTab(tab)}>{label}</button>)}</nav>
          {activeTab === "identity" && <div className="tf-link-tab-panel"><div className="link-form-grid"><label>Nom de la page<input value={draft.title} maxLength={80} onChange={event => updateDraft({ ...draft, title: event.target.value })} /></label><label>Slug public<div className="slug-input"><span>/p/</span><input value={draft.slug} maxLength={50} onChange={event => updateDraft({ ...draft, slug: slugify(event.target.value) })} /></div></label></div><label>Bio<textarea value={draft.bio} maxLength={240} rows={3} onChange={event => updateDraft({ ...draft, bio: event.target.value })} placeholder="Présentez votre activité en quelques mots…" /></label>
            <div className="tf-link-media-control"><div><b>Photo de profil</b><small>{selectedProfileMedia?.title ?? (draft.avatar_url ? "Image via URL externe" : "Aucune image choisie")}</small></div><div>{selectedProfileMedia?.display_url ? <img src={selectedProfileMedia.display_url} alt="Aperçu de la photo de profil" /> : draft.avatar_url ? <img src={draft.avatar_url} alt="Aperçu de la photo de profil" /> : null}<button className="btn-secondary" onClick={() => { setMediaPicker({ target: "profile" }); void loadMedia(); }}><ImageIcon size={14} /> Choisir dans la Bibliothèque</button><label className="btn-secondary upload-button" onClick={() => setMediaPicker({ target: "profile" })}><Plus size={14} /> Importer<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={importMedia} /></label>{(draft.avatar_media_id || draft.avatar_url) && <button className="btn-quiet" onClick={() => updateDraft({ ...draft, avatar_media_id: null, avatar_url: "" })}><X size={14} /> Retirer</button>}</div></div>
            <label>URL d’image externe (optionnelle)<input type="url" value={draft.avatar_url} onChange={event => updateDraft({ ...draft, avatar_url: event.target.value, avatar_media_id: null })} placeholder="https://…" /></label>
            <div className="link-toggle-row"><label><input type="checkbox" checked={draft.verified} onChange={event => updateDraft({ ...draft, verified: event.target.checked })} /> Badge vérifié</label><label><input type="checkbox" checked={draft.online} onChange={event => updateDraft({ ...draft, online: event.target.checked })} /> Badge en ligne</label></div>
          </div>}
          {activeTab === "design" && <div className="tf-link-tab-panel"><div className="link-editor-subhead"><h3>Templates de départ</h3><span>Personnalisez ensuite les couleurs.</span></div><div className="tf-link-templates">{templates.map(template => <button key={template.id} className="tf-link-template" style={{ background: template.theme.background, color: template.theme.text, borderColor: template.theme.accent }} onClick={() => updateDraft(value => ({ ...value, theme: { ...template.theme } }))}><i style={{ background: template.theme.accent }} /><b>{template.name}</b><small>Aperçu de style</small></button>)}</div><div className="tf-link-colors">{[["accent", "Couleur d’accent"], ["background", "Arrière-plan"], ["card", "Fond des cartes"], ["text", "Texte"]].map(([key, label]) => <label key={key}>{label}<span><input type="color" value={draft.theme[key] ?? "#ffffff"} onChange={event => setThemeColor(key, event.target.value)} /><input value={draft.theme[key] ?? ""} onChange={event => setThemeColor(key, event.target.value)} /></span></label>)}</div></div>}
          {activeTab === "content" && <div className="tf-link-tab-panel"><div className="link-editor-subhead"><h3>Boutons et liens externes</h3><span>{draft.links.length} liens</span></div><div className="link-builder-list">{draft.links.map((link, index) => <div className="link-builder-row" key={link.id} draggable onDragStart={() => setDragIndex(index)} onDragOver={event => event.preventDefault()} onDrop={() => { if (dragIndex === null || dragIndex === index) return; const links = [...draft.links]; const [item] = links.splice(dragIndex, 1); links.splice(index, 0, item); updateDraft({ ...draft, links }); setDragIndex(null); }}><GripVertical size={15} /><input aria-label="Nom du bouton" value={link.label} onChange={event => updateDraft({ ...draft, links: draft.links.map(item => item.id === link.id ? { ...item, label: event.target.value } : item) })} /><input aria-label="URL du bouton" value={link.url} onChange={event => updateDraft({ ...draft, links: draft.links.map(item => item.id === link.id ? { ...item, url: event.target.value } : item) })} /><button type="button" onClick={() => moveLink(index, -1)} aria-label="Monter"><ChevronUp size={14} /></button><button type="button" onClick={() => moveLink(index, 1)} aria-label="Descendre"><ChevronDown size={14} /></button><button type="button" onClick={() => duplicateLink(link)} aria-label="Dupliquer" title="Dupliquer"><Copy size={14} /></button><button type="button" className="danger-icon" onClick={() => removeLink(link)} aria-label="Supprimer" title="Supprimer"><X size={14} /></button><div className="tf-link-expiry"><label title={canUseAdvancedFeatures ? "Expiration activée pour ce lien" : "Votre forfait ne fournit pas encore les fonctions Link Page avancées."}><input type="checkbox" checked={Boolean(link.expiresAt)} disabled={!canUseAdvancedFeatures} onChange={event => updateDraft({ ...draft, links: draft.links.map(item => item.id === link.id ? { ...item, expiresAt: event.target.checked ? new Date(Date.now() + 7 * 86400000).toISOString() : null } : item) })} /> Expiration</label>{link.expiresAt && <input aria-label="Date d’expiration" type="datetime-local" value={dateTimeInputValue(link.expiresAt)} onChange={event => updateDraft({ ...draft, links: draft.links.map(item => item.id === link.id ? { ...item, expiresAt: event.target.value ? new Date(event.target.value).toISOString() : null } : item) })} />}</div></div>)}</div>
            <div className="link-add-row"><input placeholder="Nom du bouton" value={newLink.label} onChange={event => setNewLink({ ...newLink, label: event.target.value })} /><input placeholder="https://…" value={newLink.url} onChange={event => setNewLink({ ...newLink, url: event.target.value })} /><button type="button" className="btn-secondary" onClick={addLink}><Plus size={14} /> Ajouter</button></div>
            <div className="link-editor-subhead tf-sections-title"><h3>Sections multimédias</h3><span>{draft.sections.length} sections</span></div><div className="tf-section-add"><input placeholder="Titre de section" value={sectionDraft.title} onChange={event => setSectionDraft({ ...sectionDraft, title: event.target.value })} /><input placeholder="Texte facultatif" value={sectionDraft.body} onChange={event => setSectionDraft({ ...sectionDraft, body: event.target.value })} /><button type="button" className="btn-secondary" onClick={() => addSection("text")}><Plus size={13} /> Texte</button><button type="button" className="btn-secondary" onClick={() => addSection("image")}><ImageIcon size={13} /> Image</button><button type="button" className="btn-secondary" onClick={() => addSection("video")}><Video size={13} /> Vidéo</button></div>
            <div className="tf-link-sections">{draft.sections.map((section, index) => { const item = section.mediaId === null ? undefined : assetById.get(section.mediaId); return <article className="tf-link-section-editor" key={section.id} draggable onDragStart={() => setDragSectionIndex(index)} onDragOver={event => event.preventDefault()} onDrop={() => { if (dragSectionIndex === null || dragSectionIndex === index) return; const sections = [...draft.sections]; const [moving] = sections.splice(dragSectionIndex, 1); sections.splice(index, 0, moving); updateDraft({ ...draft, sections: sections.map((value, order) => ({ ...value, order })) }); setDragSectionIndex(null); }}><div className="tf-link-section-head"><GripVertical size={14} /><span>{section.type === "text" ? "TEXTE" : section.type === "video" ? "VIDÉO" : "IMAGE"}</span><button type="button" onClick={() => moveSection(index, -1)} aria-label="Section précédente"><ChevronUp size={14} /></button><button type="button" onClick={() => moveSection(index, 1)} aria-label="Section suivante"><ChevronDown size={14} /></button><button type="button" className="danger-icon" onClick={() => updateDraft({ ...draft, sections: draft.sections.filter(value => value.id !== section.id) })} aria-label="Supprimer la section"><X size={14} /></button></div><input aria-label="Titre de la section" value={section.title} onChange={event => updateDraft({ ...draft, sections: draft.sections.map(value => value.id === section.id ? { ...value, title: event.target.value } : value) })} placeholder="Titre" /><textarea aria-label="Texte de la section" rows={2} value={section.body} onChange={event => updateDraft({ ...draft, sections: draft.sections.map(value => value.id === section.id ? { ...value, body: event.target.value } : value) })} placeholder="Texte" />{item?.display_url && <div className="tf-section-media-preview">{section.type === "video" ? <video src={item.display_url} controls muted playsInline /> : <img src={item.display_url} alt={item.title} />}<span>{item.title}</span></div>}<div className="tf-section-media-actions"><button type="button" className="btn-small" onClick={() => { setMediaPicker({ target: "section", sectionId: section.id }); void loadMedia(); }}>Choisir dans la Bibliothèque</button><label className="btn-small upload-button" onClick={() => setMediaPicker({ target: "section", sectionId: section.id })}>Importer<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" hidden onChange={importMedia} /></label>{section.mediaId !== null && <button type="button" className="tf-text-button danger" onClick={() => updateDraft({ ...draft, sections: draft.sections.map(value => value.id === section.id ? { ...value, mediaId: null } : value) })}>Retirer le média</button>}</div></article>; })}</div>
          </div>}
          {activeTab === "publish" && <div className="tf-link-tab-panel"><div className="tf-link-publish-card"><div><b>{draft.is_active ? "Cette page est publiée" : "Cette page est un brouillon"}</b><span>{draft.is_active ? "Elle est accessible au public à son adresse /p/slug." : "Le brouillon reste privé et n’est pas affiché publiquement."}</span></div><div className="tf-link-public-url">{publicUrl || "/p/votre-nom"}<button type="button" className="icon-button" disabled={!publicUrl} onClick={() => { void navigator.clipboard?.writeText(publicUrl); toast.success("URL copiée"); }} aria-label="Copier l’adresse"><Copy size={14} /></button></div>{editing && publicUrl && draft.is_active && <div className="tf-link-qr"><QRCodeSVG value={publicUrl} size={144} level="M" includeMargin /><span>QR code de la page publique</span><a className="btn-small" href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(document.querySelector(".tf-link-qr svg")?.outerHTML ?? "")}`} download={`${slugify(draft.slug) || "link-page"}-qr.svg`}>Télécharger le QR</a></div>}<div className="secure-note"><Eye size={14} /> Le preview à droite reflète les modifications non enregistrées; publier les rend visibles dans /p/nom.</div></div></div>}
          {activeTab === "stats" && <div className="tf-link-tab-panel">{current ? <><div className="link-analytics-grid"><div><Eye size={16} /><b>{current.views ?? 0}</b><span>Vues</span></div><div><Users size={16} /><b>{current.unique_visitors ?? 0}</b><span>Visiteurs uniques</span></div><div><BarChart3 size={16} /><b>{current.clicks ?? 0}</b><span>Clics</span></div><div><Link2 size={16} /><b>{current.views ? `${Math.round((current.clicks / current.views) * 100)}%` : "0%"}</b><span>CTR global</span></div></div>{canUseAdvancedFeatures ? <div className="tf-link-button-stats"><h3>Clics par bouton</h3>{draft.links.map(link => <div key={link.id}><span>{link.label || "Bouton sans titre"}</span><b>{clickStats[link.id] ?? 0}</b></div>)}{!draft.links.length && <p>Ajoutez des boutons pour voir leurs statistiques.</p>}</div> : <div className="tf-link-advanced-note"><b>Statistiques détaillées réservées aux plans avec analytics avancées</b><span>Les vues, visiteurs, clics et CTR généraux restent visibles. Les clics détaillés par bouton sont verrouillés si advanced_analytics est désactivé par le plan actif.</span></div>}<div className="tf-link-advanced-note"><b>Fonctions de suivi avancées non activées</b><span>Meta Pixel, TikTok Pixel, tests A/B, redirection mobile, restrictions géographiques, vérification d’âge et protection anti-copie ne sont pas actifs. Aucun pixel tiers n’est chargé.</span></div></> : <div className="link-pages-empty"><BarChart3 size={20} /><p>Enregistrez une page pour voir ses statistiques.</p></div>}</div>}
          <div className="link-editor-actions"><button type="button" className="btn-secondary" onClick={() => void savePage(Boolean(current?.is_active))} disabled={saving}>{saving ? <Loader2 className="spin" size={15} /> : <Save size={15} />} {current?.is_active ? "Enregistrer les modifications publiées" : "Enregistrer le brouillon"}</button><button type="button" className="btn-primary" onClick={() => void savePage(true)} disabled={saving}>{saving ? <Loader2 className="spin" size={15} /> : <Check size={15} />} Publier</button></div>
        </div></section>
        <aside className="link-live-preview"><div className="tf-preview-controls"><div className="eyebrow">APERÇU EN DIRECT</div><div className="tf-preview-actions"><button className={previewMode === "mobile" ? "active" : ""} onClick={() => setPreviewMode("mobile")} title="Aperçu mobile"><Smartphone size={14} /> Mobile</button><button className={previewMode === "desktop" ? "active" : ""} onClick={() => setPreviewMode("desktop")} title="Aperçu ordinateur"><Monitor size={14} /> Bureau</button><button className="tf-preview-expand" onClick={() => setPreviewExpanded(value => !value)} title={previewExpanded ? "Réduire l’aperçu" : "Agrandir l’aperçu"}>{previewExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}</button></div></div><div className={`link-preview-frame ${previewMode === "desktop" ? "desktop" : ""} ${previewExpanded ? "expanded" : ""}`} style={{ background: draft.theme.background, color: draft.theme.text }}><div className="link-preview-profile">{selectedProfileMedia?.display_url ? <img src={selectedProfileMedia.display_url} alt="" /> : draft.avatar_url ? <img src={draft.avatar_url} alt="" /> : <span style={{ background: draft.theme.accent }}>{(draft.title || "M").slice(0, 1)}</span>}<b>{draft.title || "Ma Link Page"}</b><small>{draft.bio || "Votre bio apparaîtra ici."}</small></div>{draft.links.filter(link => link.enabled && !linkExpired(link)).map((link, index) => <div className="link-preview-button preview-drag-item" key={link.id} draggable onDragStart={() => setDragIndex(index)} onDragOver={event => event.preventDefault()} onDrop={() => { if (dragIndex !== null) movePreviewLink(dragIndex, index); setDragIndex(null); }} style={{ background: draft.theme.card, color: draft.theme.text, borderColor: `${draft.theme.accent}35` }}><span>{link.label || "Votre bouton"}</span><span className="link-preview-item-actions"><button type="button" onClick={() => setActiveTab("content")} title="Modifier"><Pencil size={11} /></button><button type="button" onClick={() => duplicateLink(link)} title="Dupliquer"><Copy size={11} /></button><button type="button" onClick={() => removeLink(link)} title="Supprimer"><Trash2 size={11} /></button><ArrowRight size={13} /></span></div>)}{draft.sections.map((section, sectionIndex) => { const item = section.mediaId === null ? undefined : assetById.get(section.mediaId); return <div className="tf-preview-section preview-drag-item" key={section.id} draggable onDragStart={() => setDragSectionIndex(sectionIndex)} onDragOver={event => event.preventDefault()} onDrop={() => { if (dragSectionIndex !== null) movePreviewSection(dragSectionIndex, sectionIndex); setDragSectionIndex(null); }} style={{ background: draft.theme.card }}><div className="tf-preview-section-actions"><button type="button" onClick={() => setActiveTab("content")} title="Modifier"><Pencil size={11} /></button><GripVertical size={12} /></div>{section.title && <b>{section.title}</b>}{section.body && <small>{section.body}</small>}{item?.display_url && (section.type === "video" ? <video src={item.display_url} controls muted playsInline /> : <img src={item.display_url} alt={section.title || item.title} />)}{!item && section.type !== "text" && <small>Sélectionnez un média</small>}</div>; })}<small className="tf-preview-public-status">{draft.is_active ? "Publié · modifications non enregistrées" : "Brouillon privé"}</small></div></aside>
      </div>
    </div>
    {mediaPicker && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setMediaPicker(null); }}><div className="modal-card wide tf-library-picker" role="dialog" aria-modal="true" aria-label="Choisir un média dans la Bibliothèque"><div className="modal-top"><div><div className="eyebrow">BIBLIOTHÈQUE MULTIMÉDIA</div><h2>Réutiliser un média existant</h2></div><button className="icon-button" onClick={() => setMediaPicker(null)} aria-label="Fermer"><X size={18} /></button></div><div className="tf-library-picker-grid">{loadingMedia && <Loader2 className="spin" />}{media.map(item => <button key={item.id} className="tf-library-picker-item" onClick={() => chooseMedia(item)}>{item.display_url ? item.media_type === "video" ? <video src={item.display_url} muted playsInline /> : <img src={item.display_url} alt="" /> : <ImageIcon size={22} />}<b>{item.title}</b><small>{item.media_type} · {item.mime_type ?? "type inconnu"}</small></button>)}{!loadingMedia && !media.length && <p>Votre Bibliothèque ne contient pas encore de média. Importez-en un depuis cet éditeur ou la Bibliothèque.</p>}</div><div className="tf-library-picker-upload"><label className="btn-primary upload-button">Importer un nouveau média<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" hidden disabled={uploading} onChange={importMedia} /></label>{uploading && <div className="tf-upload-progress"><span>{uploadName || "Import"}</span><b>{uploadProgress}%</b><i><em style={{ width: `${uploadProgress}%` }} /></i></div>}</div></div></div>}
    {uploading && !mediaPicker && <div className="tf-link-upload-float" role="status"><span>Import de {uploadName}</span><b>{uploadProgress}%</b><i><em style={{ width: `${uploadProgress}%` }} /></i></div>}
  </main>;
}
