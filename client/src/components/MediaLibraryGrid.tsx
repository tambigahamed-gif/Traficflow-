import { useMemo, useState } from "react";
import { CalendarPlus, Check, Eye, Image, Play, Trash2, X } from "lucide-react";
import type { AccountRow, FolderRow, MediaRow, PostRow } from "@/lib/workspace-data";
import { toast } from "sonner";

type MediaItem = MediaRow & { display_url: string | null };

export function MediaLibraryGrid({
  media,
  accounts,
  folders,
  posts,
  mediaLinks,
  referencedMediaIds,
  usageKnown,
  pending,
  onDelete,
  onDeleteMany,
  onUpdateTags,
  onUpdateFolder,
  onLinkAccount,
  onCompose,
}: {
  media: MediaItem[];
  accounts: AccountRow[];
  folders: FolderRow[];
  posts: PostRow[];
  mediaLinks: { media_id: number; social_account_id: number }[];
  referencedMediaIds: number[];
  usageKnown: boolean;
  pending: boolean;
  onDelete: (id: number) => void;
  onDeleteMany: (ids: number[]) => void;
  onUpdateTags: (id: number, current: string) => void;
  onUpdateFolder: (id: number, folderId: string) => void;
  onLinkAccount: (mediaId: number, accountId: string) => void;
  onCompose: (mediaId: number) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [preview, setPreview] = useState<MediaItem | null>(null);
  const usedMediaIds = useMemo(() => new Set([...posts.flatMap(post => post.media_id === null ? [] : [post.media_id]), ...referencedMediaIds]), [posts, referencedMediaIds]);
  const toggle = (id: number) => setSelectedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  const bulkDelete = () => {
    if (!usageKnown) {
      toast.error("Les références des Link Pages ne sont pas vérifiées; suppression verrouillée.");
      return;
    }
    const deletable = selectedIds.filter(id => !usedMediaIds.has(id));
    const protectedCount = selectedIds.length - deletable.length;
    if (!deletable.length) {
      toast.error("Tous les médias sélectionnés sont utilisés par une publication; ils sont protégés.");
      return;
    }
    const message = `Retirer ${deletable.length} média(s) non utilisés ?${protectedCount ? ` ${protectedCount} média(s) liés à des publications ou des Link Pages resteront protégés.` : ""}`;
    if (!window.confirm(message)) return;
    onDeleteMany(deletable);
    setSelectedIds([]);
  };

  return <>
    {selectedIds.length > 0 && <div className="tf-media-bulk-bar" role="region" aria-label="Actions sur la sélection">
      <span>{selectedIds.length} média(s) sélectionné(s)</span>
      <button className="btn-small" onClick={() => setSelectedIds([])}><X size={13} /> Annuler</button>
      <button className="btn-small danger" disabled={pending} onClick={bulkDelete}><Trash2 size={13} /> Supprimer la sélection</button>
    </div>}
    {media.length > 0 && <div className="media-grid tf-media-grid">{media.map(item => {
      const linked = mediaLinks.filter(link => link.media_id === item.id);
      const used = usedMediaIds.has(item.id);
      const selected = selectedIds.includes(item.id);
      return <article className={`media-card tf-media-card ${selected ? "is-selected" : ""}`} key={item.id}>
        <div className="media-image tf-media-thumb">
          {item.display_url ? item.media_type === "video"
            ? <video src={item.display_url} preload="metadata" muted playsInline aria-label={`Aperçu vidéo : ${item.title}`} onClick={() => setPreview(item)} />
            : <img src={item.display_url} alt={item.title} loading="lazy" onClick={() => setPreview(item)} />
            : <div className="tf-media-placeholder"><Image size={24} /><span>Média privé</span></div>}
          {item.media_type === "video" && <span className="video-chip">VIDÉO</span>}
          <label className="tf-media-select" aria-label={`Sélectionner ${item.title}`}><input type="checkbox" checked={selected} onChange={() => toggle(item.id)} /><span>{selected && <Check size={13} />}</span></label>
          <button className="tf-media-preview-btn" onClick={() => setPreview(item)} aria-label={`Agrandir ${item.title}`}><Eye size={14} /></button>
          {used && <span className="tf-media-used">Utilisé</span>}
          {!usageKnown && <span className="tf-media-used">Vérification…</span>}
        </div>
        <div className="media-card-body">
          <b title={item.title}>{item.title}</b>
          <span>{item.media_type === "video" ? (item.mime_type ?? "Vidéo") : (item.mime_type ?? "Image")} <i /> Ajouté le {new Date(item.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}</span>
          {typeof item.byte_size === "number" && <small className="tf-media-size">{(item.byte_size / (1024 * 1024)).toFixed(1)} Mo</small>}
          <div className="tag-row">{item.tags.split(",").map(tag => tag.trim()).filter(Boolean).slice(0, 4).map(tag => <i key={tag}>#{tag.replace(/^#/, "")}</i>)}</div>
          <div className="tf-media-row-actions">
            <button className="tf-text-button" onClick={() => onUpdateTags(item.id, item.tags)}>Modifier les tags</button>
            <select aria-label="Déplacer vers un dossier" value={item.folder_id ?? "none"} onChange={event => onUpdateFolder(item.id, event.target.value)}><option value="none">Sans dossier</option>{folders.map(folder => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select>
            <button className="tf-text-button danger" disabled={used || !usageKnown} title={used ? "Média conservé car utilisé par une publication ou une Link Page" : !usageKnown ? "Vérification des références Link Pages en cours" : "Retirer le média"} onClick={() => onDelete(item.id)}><Trash2 size={12} /> Retirer</button>
          </div>
          <div className="tf-media-link-row"><span>{linked.length ? linked.map(row => accounts.find(account => account.id === row.social_account_id)?.handle).filter(Boolean).join(", ") : "Disponible pour le Workspace"}</span>
            <select aria-label="Compte à lier" defaultValue="" onChange={event => { const value = event.target.value; event.currentTarget.value = ""; if (value) onLinkAccount(item.id, value); }}><option value="">Associer un compte…</option>{accounts.map(account => <option key={account.id} value={account.id}>{account.platform} · {account.handle}</option>)}</select>
          </div>
          <div className="tf-media-actions"><button className="btn-small" onClick={() => setPreview(item)}><Eye size={12} /> Aperçu</button><button className="btn-small primary" onClick={() => onCompose(item.id)}><CalendarPlus size={12} /> Préparer une publication</button></div>
        </div>
      </article>;
    })}</div>}
    {!media.length && <div className="panel tf-media-empty"><div><Image size={25} /><b>Aucun média ne correspond à cette recherche</b><span>Modifiez les filtres ou importez un média dans votre bibliothèque.</span></div></div>}
    {preview && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setPreview(null); }}><div className="modal-card tf-media-preview-modal" role="dialog" aria-modal="true" aria-label={`Aperçu ${preview.title}`}>
      <div className="modal-top"><div><div className="eyebrow">APERÇU DU MÉDIA</div><h2>{preview.title}</h2></div><button className="icon-button" onClick={() => setPreview(null)} aria-label="Fermer"><X size={18} /></button></div>
      <div className="tf-media-preview-stage">{preview.display_url ? preview.media_type === "video" ? <video src={preview.display_url} controls playsInline preload="metadata" /> : <img src={preview.display_url} alt={preview.title} /> : <div className="tf-media-placeholder"><Image size={30} /><span>URL signée indisponible</span></div>}</div>
      <div className="tf-media-preview-footer"><span>{preview.mime_type ?? preview.media_type} · Ajouté le {new Date(preview.created_at).toLocaleString("fr-FR")}</span><button className="btn-primary" onClick={() => { setPreview(null); onCompose(preview.id); }}><Play size={14} /> Utiliser dans une publication</button></div>
    </div></div>}
  </>;
}
