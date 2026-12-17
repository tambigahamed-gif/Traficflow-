import * as React from "react";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { supabase, type TrafficWorkspace } from "@/lib/supabase";
import { emptyWorkspaceSnapshot, fetchWorkspaceSnapshot, type WorkspaceSnapshot } from "@/lib/workspace-data";
import { toast } from "sonner";
import {
  Activity, ArrowRight, ArrowUpRight, BarChart3, Bell, Briefcase, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Command, FileText, Filter, Hash, Image, Instagram, LayoutDashboard, Link2, ListFilter, Loader2, LogOut, Menu, MessageCircle, MoreHorizontal, Moon, PanelLeftClose, PanelLeftOpen, Plus, Search, Send, Settings2, ShieldCheck, Sparkles, Sun, Trash2, Upload, Users, WandSparkles, X, Youtube, Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import BrandMark from "@/components/BrandMark";
import { SOCIAL_PLATFORM_COLORS, SocialPlatformIcon, type SocialPlatform } from "@/components/SocialPlatformIcon";
import { isRetiredSocialPlatform, isSupportedSocialPlatform, SOCIAL_PLATFORMS } from "@shared/social-platforms";
import { AuthGate, TeamView, SubscriptionView, CalendarV2View, LibraryControls, AutomationV2View, NotificationsV2View, WorkspaceSettingsView } from "@/components/TrafficFlowV2";
import ModeHome from "@/components/simple-mode/ModeHome";
import { useAppMode } from "@/contexts/AppModeContext";
import { APP_MODE_DETAILS, APP_MODES, isNavigationVisible, type AppMode } from "@/lib/app-mode";
import { useTheme } from "@/contexts/ThemeContext";
import BusinessView from "@/components/business/BusinessView";
import IntelligenceView from "@/components/intelligence/IntelligenceView";
import HelpCenter from "@/components/HelpCenter";
import { AI_GENERATION_TASK_LABELS, type AiGenerationTask } from "@shared/ai";
import { MediaLibraryGrid } from "@/components/MediaLibraryGrid";
import { uploadMediaResumable, validateMediaFile } from "@/lib/media-upload";

type View = "dashboard" | "accounts" | "content" | "link-pages" | "calendar" | "posts" | "interactions" | "assistants" | "analytics" | "intelligence" | "automations" | "team" | "business" | "notifications" | "billing" | "settings";
type LegacyView = View | "subscriptions";
type Platform = SocialPlatform;
const navigation: { id: View; path: string; label: string; icon: LucideIcon; group: string }[] = [
  { id: "dashboard", path: "/dashboard", label: "Vue d’ensemble", icon: LayoutDashboard, group: "ESPACE" },
  { id: "accounts", path: "/comptes", label: "Comptes sociaux", icon: Users, group: "ESPACE" },
  { id: "content", path: "/contenus", label: "Bibliothèque", icon: Image, group: "CRÉATION" },
  { id: "link-pages", path: "/link-pages", label: "Link Pages", icon: Link2, group: "CRÉATION" },
  { id: "calendar", path: "/calendrier", label: "Calendrier", icon: CalendarDays, group: "CRÉATION" },
  { id: "posts", path: "/publications", label: "Publications", icon: FileText, group: "CRÉATION" },
  { id: "interactions", path: "/interactions", label: "Interactions", icon: MessageCircle, group: "ENGAGEMENT" },
  { id: "assistants", path: "/assistants", label: "Assistants IA", icon: Sparkles, group: "INTELLIGENCE" },
  { id: "analytics", path: "/analytics", label: "Analytics", icon: BarChart3, group: "INTELLIGENCE" },
  { id: "intelligence", path: "/intelligence", label: "Intelligence", icon: Activity, group: "INTELLIGENCE" },
  { id: "automations", path: "/automatisations", label: "Automatisations", icon: Zap, group: "INTELLIGENCE" },
  { id: "team", path: "/equipe", label: "Équipe & VA", icon: Users, group: "GESTION" },
  { id: "business", path: "/business", label: "Business", icon: Briefcase, group: "GESTION" },
  { id: "notifications", path: "/notifications", label: "Notifications", icon: Bell, group: "GESTION" },
  { id: "billing", path: "/abonnement", label: "Abonnement", icon: ShieldCheck, group: "GESTION" },
  { id: "settings", path: "/parametres", label: "Paramètres", icon: Settings2, group: "GESTION" },
];
const platforms = SOCIAL_PLATFORMS;
const accountCreationPlatforms: readonly Platform[] = SOCIAL_PLATFORMS;
const settingsPlatforms = SOCIAL_PLATFORMS;
const platformTone: Record<string, string> = { Instagram: "ig", TikTok: "tt", X: "xx", YouTube: "yt", Facebook: "fb", Threads: "th" };
const dateLabel = (value?: Date | string | null, options?: Intl.DateTimeFormatOptions) => value ? new Date(value).toLocaleString("fr-FR", options ?? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";
const formatCount = (n: number) => new Intl.NumberFormat("fr-FR", { notation: n >= 10000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(n);
const toLocalDateTime = (date: Date) => { const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return local.toISOString().slice(0, 16); };
function PlatformMark({ platform, size = "md" }: { platform: string; size?: "sm" | "md" | "lg" }) {
  const socialPlatform = isSupportedSocialPlatform(platform) ? platform : undefined;
  const Icon = platform === "Instagram" ? Instagram : platform === "YouTube" ? Youtube : platform === "Facebook" ? Users : platform === "TikTok" ? Activity : Hash;
  const iconSize = size === "lg" ? 19 : size === "md" ? 15 : 12;
  const tone = isRetiredSocialPlatform(platform) ? "retired" : platformTone[platform] ?? "generic";
  return <span className={`platform-mark ${tone}`} aria-label={isRetiredSocialPlatform(platform) ? "Plateforme retirée" : platform} title={isRetiredSocialPlatform(platform) ? "Plateforme retirée — historique conservé" : platform}>{socialPlatform ? <SocialPlatformIcon platform={socialPlatform} size={iconSize} style={{ color: SOCIAL_PLATFORM_COLORS[socialPlatform] }} /> : <Icon size={iconSize} strokeWidth={2.3} />}</span>;
}
function StatusPill({ status }: { status: string }) {
  const map: Record<string, [string, string]> = { scheduled: ["Programmé", "scheduled"], processing: ["En cours", "scheduled"], published: ["Publié", "published"], failed: ["Échec", "failed"], draft: ["Brouillon", "draft"], pending: ["À connecter", "pending"], connected: ["Connecté", "published"], disconnected: ["Déconnecté", "failed"], error: ["Reconnexion requise", "failed"] };
  const [label, style] = map[status] ?? [status, "draft"];
  return <span className={`status-pill ${style}`}><i />{label}</span>;
}
function SectionHeading({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle?: string; action?: React.ReactNode }) {
  return <div className="section-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action}</div>;
}
function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: React.ReactNode }) {
  return <div className="empty-state"><div className="empty-icon"><Icon size={21} /></div><h3>{title}</h3><p>{text}</p>{action}</div>;
}
function MiniBars({ values, accent = false }: { values: number[]; accent?: boolean }) {
  const max = Math.max(...values, 1);
  return <div className={`mini-bars ${accent ? "accent-bars" : ""}`} aria-hidden="true">{values.map((v, i) => <span key={i} style={{ height: `${Math.max(8, v / max * 100)}%` }} />)}</div>;
}

function canConnectSocialAccount(workspace: TrafficWorkspace | undefined, snapshot: WorkspaceSnapshot, userId: string, accountId: number) {
  if (!workspace || !userId) return false;
  if (workspace.role === "owner" || workspace.role === "admin") return true;
  const member = snapshot.members.find(row => row.user_id === userId && row.status === "active");
  const assignment = snapshot.assignments.find(row => row.user_id === userId && row.social_account_id === accountId);
  if (!member || !assignment) return false;
  if (workspace.role === "manager") return true;
  const memberPermissions = member.permissions as Record<string, unknown> | null;
  const accountPermissions = assignment.permissions as Record<string, unknown> | null;
  return workspace.role === "va" && memberPermissions?.manage_social_accounts === true && accountPermissions?.manage_social_accounts === true;
}

export default function Home() {
  const { user, loading, isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { mode, setMode } = useAppMode();
  const [location, setLocation] = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return typeof window !== "undefined" && window.localStorage.getItem("trafficflow-sidebar-collapsed") === "true"; } catch { return false; }
  });
  const [helpOpen, setHelpOpen] = useState(false);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState(() => typeof window !== "undefined" ? localStorage.getItem("trafficflow-workspace") ?? "" : "");
  const [passwordRecovery, setPasswordRecovery] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery");
  const [newPassword, setNewPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [workspaceRefresh, setWorkspaceRefresh] = useState(0);
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>(emptyWorkspaceSnapshot());
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [inviteToken, setInviteToken] = useState(() => typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("invite") ?? "" : "");
  const attemptedInvite = useRef("");
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [workspaceCreateOpen, setWorkspaceCreateOpen] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("openHelp") !== "1") return;
    setHelpOpen(true);
    url.searchParams.delete("openHelp");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const [accountModal, setAccountModal] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);
  const [oauthBusyAccountId, setOauthBusyAccountId] = useState<number | null>(null);
  const completedOAuthReturn = useRef("");
  const [postModal, setPostModal] = useState(false);
  const [accountSearch, setAccountSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("Toutes les plateformes");
  const [contentSearch, setContentSearch] = useState("");
  const [postFilter, setPostFilter] = useState("Toutes");
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [accountForm, setAccountForm] = useState({ platform: "Instagram" as Platform, handle: "", displayName: "", niche: "Créateur" });
  const [postForm, setPostForm] = useState({ title: "", accountId: "", mediaId: "", caption: "", hashtags: "", cta: "", status: "draft" as "draft" | "scheduled", scheduledAt: toLocalDateTime(new Date(Date.now() + 86400000)) });
  const [assistantAccount, setAssistantAccount] = useState("");
  const [assistantBrief, setAssistantBrief] = useState("");
  const [assistantTask, setAssistantTask] = useState<AiGenerationTask>("caption");
  const [assistantResult, setAssistantResult] = useState("");
  const [assistantSettingsOpen, setAssistantSettingsOpen] = useState(false);
  const [assistantSettings, setAssistantSettings] = useState({ tone: "Authentique", language: "Français", style: "Clair, chaleureux et utile", audience: "Communauté intéressée par la niche", rules: "", permission: "suggestions" as "suggestions" | "preparation" | "automation" | "replies" });
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [libraryFolder, setLibraryFolder] = useState("all");
  const [libraryAccount, setLibraryAccount] = useState("all");
  const [libraryCreator, setLibraryCreator] = useState("all");
  const [libraryType, setLibraryType] = useState("all");
  const [linkPageMediaIds, setLinkPageMediaIds] = useState<number[] | null>(null);
  const [mediaLinks, setMediaLinks] = useState<Record<number,string>>({});
  const [selectedMediaId, setSelectedMediaId] = useState(0);
  const [mediaLinkBusy, setMediaLinkBusy] = useState(false);
  const utils = trpc.useUtils();
  const workspacesQuery = trpc.workspace.list.useQuery(undefined, { enabled: isAuthenticated, retry: false });
  const workspaces = workspacesQuery.data ?? [];
  const workspace = workspaces.find(row => row.workspace_id === selectedWorkspaceId) ?? workspaces[0];
  const workspaceId = workspace?.workspace_id ?? "";
  const usageQuery = trpc.billing.usage.useQuery({ workspaceId }, { enabled: Boolean(workspaceId), retry: false });
  const canManage = workspace ? ["owner", "admin"].includes(workspace.role) : false;
  const canManageTasks = workspace ? ["owner", "admin", "manager"].includes(workspace.role) : false;
  const view = navigation.find(item => item.path === location)?.id ?? "dashboard";
  const activeNav = navigation.find(item => item.id === view) ?? navigation[0];
  const aiProviderStatus = trpc.content.providers.useQuery(undefined, { enabled: isAuthenticated && view === "assistants", retry: false });
  useEffect(() => {
    const directFeatureRoute = view === "intelligence" || view === "business";
    if (!isNavigationVisible(mode, view) && !directFeatureRoute) setLocation("/dashboard");
  }, [mode, view, setLocation]);
  const refresh = useCallback(async () => {
    setWorkspaceRefresh(value => value + 1);
    await workspacesQuery.refetch();
  }, [workspacesQuery]);
  const workspaceCreate = trpc.workspace.create.useMutation({ onSuccess: async result => { const id = String(result.id); setSelectedWorkspaceId(id); localStorage.setItem("trafficflow-workspace", id); await workspacesQuery.refetch(); setWorkspaceCreateOpen(false); setNewWorkspaceName(""); toast.success("Workspace créé"); }, onError: error => toast.error(error.message) });
  const addAccount = trpc.accounts.add.useMutation({ onSuccess: async () => { await refresh(); toast.success("Compte ajouté à votre Workspace"); setAccountModal(false); setAccountForm({ platform: "Instagram", handle: "", displayName: "", niche: "Créateur" }); }, onError: error => toast.error(error.message) });
  const removeAccount = trpc.accounts.remove.useMutation({ onSuccess: refresh, onError: error => toast.error(error.message) });
  const toggleAccount = trpc.accounts.setActive.useMutation({ onSuccess: refresh, onError: error => toast.error(error.message) });
  const saveAssistant = trpc.accounts.updateAssistant.useMutation({ onSuccess: async () => { await refresh(); toast.success("Assistant mis à jour"); setAssistantSettingsOpen(false); }, onError: error => toast.error(error.message) });
  const generateCaption = trpc.content.generateCaption.useMutation({ onSuccess: result => { setAssistantResult(result.content); toast.success(`Proposition prête à relire · ${result.provider === "gemini" ? "Gemini" : "Groq"}`); }, onError: error => toast.error(error.message) });
  const submitApproval = trpc.approvals.submit.useMutation({ onError: error => toast.error(error.message) });

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event === "PASSWORD_RECOVERY") setPasswordRecovery(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    try { window.localStorage.setItem("trafficflow-sidebar-collapsed", String(sidebarCollapsed)); } catch { /* stockage local indisponible */ }
  }, [sidebarCollapsed]);

  useEffect(() => {
    if (!workspaces.length) return;
    if (!selectedWorkspaceId || !workspaces.some(row => row.workspace_id === selectedWorkspaceId)) {
      setSelectedWorkspaceId(workspaces[0].workspace_id);
      localStorage.setItem("trafficflow-workspace", workspaces[0].workspace_id);
    }
  }, [workspaces, selectedWorkspaceId]);

  useEffect(() => {
    let live = true;
    if (!isAuthenticated || !workspaceId) { setSnapshot(emptyWorkspaceSnapshot()); setSnapshotLoading(false); return () => { live = false; }; }
    setSnapshotLoading(true);
    void fetchWorkspaceSnapshot(workspaceId, canManage).then(result => { if (live) { setSnapshot(result); setSnapshotLoading(false); } }).catch(error => { if (live) { setSnapshot(emptyWorkspaceSnapshot()); setSnapshotLoading(false); toast.error(error instanceof Error ? error.message : "Chargement du Workspace impossible"); } });
    return () => { live = false; };
  }, [isAuthenticated, workspaceId, canManage, workspaceRefresh]);

  useEffect(() => {
    if (!workspaceId || view !== "content") return;
    let live = true;
    setLinkPageMediaIds(null);
    void (supabase as any).from("link_page_media").select("media_id").eq("workspace_id", workspaceId)
      .then(({ data, error }: { data: { media_id: number }[] | null; error: { message: string } | null }) => {
        if (!live) return;
        if (error) {
          setLinkPageMediaIds(null);
          toast.error("Impossible de vérifier les médias des Link Pages. La suppression reste verrouillée; vérifiez la migration 0023 et les droits RLS.");
          return;
        }
        setLinkPageMediaIds(Array.from(new Set((data ?? []).map(row => row.media_id))));
      });
    return () => { live = false; };
  }, [workspaceId, view]);

  useEffect(() => {
    if (!isAuthenticated || !inviteToken || attemptedInvite.current === inviteToken) return;
    attemptedInvite.current = inviteToken;
    void supabase.rpc("accept_workspace_invitation", { p_token: inviteToken }).then(async ({ data, error }) => {
      if (error) toast.error(error.message.includes("invitation_invalid") ? "Invitation expirée, déjà utilisée ou destinée à une autre adresse e-mail." : error.message);
      else if (data) {
        setSelectedWorkspaceId(data); localStorage.setItem("trafficflow-workspace", data);
        toast.success("Invitation acceptée : le Workspace a été ajouté à votre compte.");
        await workspacesQuery.refetch(); setLocation("/dashboard");
      }
      const url = new URL(window.location.href); url.searchParams.delete("invite"); window.history.replaceState({}, "", url.pathname + url.search + url.hash);
      setInviteToken("");
    });
  }, [isAuthenticated, inviteToken, setLocation]);

  function go(id: View) { const target = navigation.find(item => item.id === id); if (target) setLocation(target.path); setMobileNavOpen(false); }
  async function refreshSnapshotOnly() { setWorkspaceRefresh(v => v + 1); }
  async function startSocialOAuth(accountId: number, platform: string) {
    if (!workspaceId || oauthBusyAccountId !== null) return;
    setOauthBusyAccountId(accountId);
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error || !session?.access_token) throw new Error("Votre session TrafficFlow a expiré. Reconnectez-vous puis réessayez.");
      const query = new URLSearchParams({ workspaceId, accountId: String(accountId) });
      const response = await fetch(`/api/social/oauth/${encodeURIComponent(platform)}/start?${query}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${session.access_token}`, Accept: "application/json" },
        credentials: "same-origin",
      });
      const result = await response.json().catch(() => ({})) as { authorizationUrl?: string; error?: string };
      if (!response.ok || !result.authorizationUrl) {
        const variableHelp: Record<string, string> = {
          Instagram: "INSTAGRAM_CLIENT_ID + INSTAGRAM_CLIENT_SECRET (ou META_APP_ID + META_APP_SECRET)",
          Facebook: "FACEBOOK_CLIENT_ID + FACEBOOK_CLIENT_SECRET (ou META_APP_ID + META_APP_SECRET)",
          Threads: "THREADS_CLIENT_ID + THREADS_CLIENT_SECRET (ou META_APP_ID + META_APP_SECRET)",
          TikTok: "TIKTOK_CLIENT_KEY + TIKTOK_CLIENT_SECRET",
          YouTube: "YOUTUBE_CLIENT_ID + YOUTUBE_CLIENT_SECRET (ou GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET)",
          LinkedIn: "LINKEDIN_CLIENT_ID + LINKEDIN_CLIENT_SECRET",
          X: "X_CLIENT_ID + X_CLIENT_SECRET",
        };
        if (result.error === "oauth_provider_not_configured") throw new Error(`OAuth ${platform} n’est pas configuré sur le serveur. Ajoutez ${variableHelp[platform] ?? "les identifiants développeur du réseau"}, puis redéployez le serveur.`);
        if (result.error === "social_account_access_denied") throw new Error("Votre rôle ou affectation ne permet pas de connecter ce compte. Demandez au propriétaire du Workspace de vérifier les droits « Gérer les comptes » et l’affectation du profil.");
        if (result.error === "social_oauth_state_secret_missing_or_too_short") throw new Error("SOCIAL_OAUTH_STATE_SECRET doit être configuré côté serveur avec au moins 32 caractères aléatoires.");
        if (result.error === "app_url_required_in_production") throw new Error("APP_URL doit être configurée côté serveur avec l’URL canonique HTTPS de TrafficFlow.");
        throw new Error(result.error ? `Le serveur OAuth a refusé la demande (${result.error}). Vérifiez la configuration serveur et les droits du compte.` : "Impossible de démarrer la connexion OAuth.");
      }
      const authorization = new URL(result.authorizationUrl);
      if (authorization.protocol !== "https:") throw new Error("Le serveur a renvoyé une adresse d’autorisation non sécurisée.");
      window.location.assign(authorization.toString());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Échec du démarrage OAuth.");
      setOauthBusyAccountId(null);
    }
  }
  useEffect(() => {
    const url = new URL(window.location.href);
    const oauth = url.searchParams.get("oauth");
    const platform = url.searchParams.get("platform") ?? "réseau social";
    if (oauth === "error") {
      const reason = url.searchParams.get("reason");
      toast.error(reason === "provider_denied" ? `L’autorisation ${platform} a été refusée ou annulée.` : "Le réseau n’a pas renvoyé de code d’autorisation valide.");
      url.searchParams.delete("oauth"); url.searchParams.delete("platform"); url.searchParams.delete("reason");
      window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
      return;
    }
    if (oauth !== "ready") return;
    const handoffKey = `${platform}:${url.searchParams.get("state") ?? "ready"}`;
    if (completedOAuthReturn.current === handoffKey) return;
    completedOAuthReturn.current = handoffKey;
    let live = true;
    void (async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error || !session?.access_token) throw new Error("Session TrafficFlow manquante au retour du réseau. Reconnectez-vous et recommencez la connexion.");
        const response = await fetch(`/api/social/oauth/${encodeURIComponent(platform)}/complete`, {
          method: "POST", headers: { Authorization: `Bearer ${session.access_token}`, Accept: "application/json" }, credentials: "same-origin",
        });
        const result = await response.json().catch(() => ({})) as { error?: string };
        if (!response.ok) throw new Error(result.error === "social_account_access_denied" ? "Votre accès au Workspace ou à ce compte a changé pendant la connexion. Demandez à un administrateur de vérifier l’affectation." : `La connexion ${platform} n’a pas abouti (${result.error ?? "erreur serveur"}). Vérifiez que l’URL de retour est autorisée chez le fournisseur et que les autorisations sont approuvées.`);
        if (!live) return;
        url.searchParams.delete("oauth"); url.searchParams.delete("platform"); url.searchParams.delete("state");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
        toast.success(`${platform} est lié au compte TrafficFlow.`);
        await workspacesQuery.refetch();
        setWorkspaceRefresh(value => value + 1);
      } catch (error) {
        if (!live) return;
        url.searchParams.delete("oauth"); url.searchParams.delete("platform"); url.searchParams.delete("state");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
        toast.error(error instanceof Error ? error.message : `La connexion ${platform} a échoué.`);
      }
    })();
    return () => { live = false; };
  }, [workspacesQuery]);

  const latestFollowerSnapshots = useMemo(() => {
    const metricKeys = ["followers_count", "follower_count", "followers", "page_follows", "subscribers"];
    const latest = new Map<number, { date: string; value: number }>();
    for (const row of snapshot.analyticsSnapshots) {
      const key = metricKeys.find(name => typeof row.metrics?.[name] === "number");
      if (!key) continue;
      const value = Number(row.metrics[key]);
      const previous = latest.get(row.social_account_id);
      if (!previous || row.metric_date > previous.date) latest.set(row.social_account_id, { date: row.metric_date, value });
    }
    return latest;
  }, [snapshot.analyticsSnapshots]);
  const accounts = useMemo(() => snapshot.accounts.map(row => ({
    id: row.id, displayName: row.display_name, handle: row.handle, platform: row.platform, niche: row.niche,
    followers: latestFollowerSnapshots.get(row.id)?.value ?? row.followers, engagementRate: String(row.engagement_rate), isActive: row.is_active,
    connectionStatus: row.connection_status, connectedAt: new Date(row.connected_at),
  })), [snapshot.accounts, latestFollowerSnapshots]);
  const selectableAccounts = useMemo(() => accounts.filter(account => isSupportedSocialPlatform(account.platform)), [accounts]);
  const selectableAccountIds = useMemo(() => new Set(selectableAccounts.map(account => account.id)), [selectableAccounts]);
  const contentPosts = useMemo(() => snapshot.posts.filter(post => !post.social_account_id || selectableAccountIds.has(post.social_account_id)), [snapshot.posts, selectableAccountIds]);
  const activeSnapshot = useMemo(() => ({ ...snapshot, accounts: snapshot.accounts.filter(account => isSupportedSocialPlatform(account.platform)), posts: contentPosts }), [snapshot, contentPosts]);
  const accountById = useMemo(() => new Map(accounts.map(account => [account.id, account])), [accounts]);
  const assistants = useMemo(() => snapshot.assistants.filter(row => selectableAccountIds.has(row.social_account_id)).map(row => ({ ...row, socialAccountId: row.social_account_id })), [snapshot.assistants, selectableAccountIds]);
  const activeAssistant = assistants.find(row => row.socialAccountId === Number(assistantAccount)) ?? assistants[0];
  const mediaItems = useMemo(() => snapshot.media.map(row => ({ id: row.id, title: row.title, mediaType: row.media_type, url: row.display_url, tags: row.tags, folder_id: row.folder_id, created_by: row.created_by })), [snapshot.media]);
  const postRows = useMemo(() => snapshot.posts.map(post => {
    const account = post.social_account_id ? accountById.get(post.social_account_id) : undefined;
    return { post: { id: post.id, title: post.title, status: post.status, scheduledAt: post.scheduled_at ? new Date(post.scheduled_at) : null, createdAt: new Date(post.created_at), caption: post.caption }, accountName: account?.displayName ?? null, platform: account ? (isRetiredSocialPlatform(account.platform) ? "Plateforme retirée" : account.platform) : null, handle: account?.handle ?? null };
  }), [snapshot.posts, accountById]);
  const summary = useMemo(() => ({
    totalAccounts: selectableAccounts.length, activeAccounts: selectableAccounts.filter(row => row.isActive).length,
    scheduledPosts: contentPosts.filter(row => row.status === "scheduled").length,
    publishedPosts: contentPosts.filter(row => row.status === "published").length,
    failedPosts: contentPosts.filter(row => row.status === "failed").length,
    totalPosts: contentPosts.length, followers: selectableAccounts.reduce((sum, row) => sum + Number(row.followers ?? 0), 0),
    engagementRate: selectableAccounts.length ? selectableAccounts.reduce((sum, row) => sum + Number(row.engagementRate ?? 0), 0) / selectableAccounts.length : 0,
    recentPosts: contentPosts.slice(0, 5).map(row => ({ id: row.id, title: row.title, status: row.status, scheduledAt: row.scheduled_at ? new Date(row.scheduled_at) : null })),
  }), [selectableAccounts, contentPosts]);
  const analytics = useMemo(() => ({
    followers: summary.followers, scheduled: summary.scheduledPosts, published: summary.publishedPosts, engagementRate: summary.engagementRate,
    byPlatform: Array.from(new Set(selectableAccounts.map(row => row.platform))).map(platform => {
      const rows = selectableAccounts.filter(row => row.platform === platform);
      return { platform, accounts: rows.length, followers: rows.reduce((sum, row) => sum + Number(row.followers ?? 0), 0) };
    }),
  }), [selectableAccounts, summary]);
  const searchedAccounts = useMemo(() => accounts.filter(row => (platformFilter === "Toutes les plateformes" || row.platform === platformFilter) && `${row.displayName} ${row.handle} ${row.platform} ${row.niche}`.toLowerCase().includes(accountSearch.toLowerCase())), [accounts, platformFilter, accountSearch]);
  const activeAssistantSettings = activeAssistant ? { tone: activeAssistant.tone, language: activeAssistant.language, style: activeAssistant.style, audience: activeAssistant.audience, rules: activeAssistant.rules ?? "", permission: (activeAssistant.permission as typeof assistantSettings.permission) || "suggestions" } : assistantSettings;
  const mediaLinksForLibrary = snapshot.mediaAccountLinks ?? [];
  const filteredMedia = useMemo(() => snapshot.media.filter(row => {
    const query = contentSearch.trim().toLowerCase();
    const matchSearch = !query || `${row.title} ${row.tags}`.toLowerCase().includes(query);
    const matchFolder = libraryFolder === "all" || row.folder_id === libraryFolder;
    const matchCreator = libraryCreator === "all" || row.created_by === libraryCreator;
    const matchType = libraryType === "all" || row.media_type === libraryType;
    const linked = mediaLinksForLibrary.filter(link => link.media_id === row.id);
    const matchAccount = libraryAccount === "all" || linked.some(link => String(link.social_account_id) === libraryAccount);
    return matchSearch && matchFolder && matchCreator && matchType && matchAccount;
  }), [snapshot.media, mediaLinksForLibrary, contentSearch, libraryFolder, libraryCreator, libraryType, libraryAccount]);

  const [postFormOpen, setPostFormOpen] = useState(false);
  const [postSaving, setPostSaving] = useState(false);
  const [postDeleteBusy, setPostDeleteBusy] = useState(false);
  const [postRowFilter, setPostRowFilter] = useState("Toutes");
  const [assistantModal, setAssistantModal] = useState(false);
  const [uploadLabel, setUploadLabel] = useState("");

  function submitAccount(event: FormEvent) { event.preventDefault(); addAccount.mutate({ workspaceId, ...accountForm }); }
  async function submitPost(event: FormEvent) {
    event.preventDefault(); if (!workspaceId) return;
    if (postForm.status === "scheduled" && !usageQuery.data) { toast.error("Le forfait effectif n’est pas encore vérifié. Réessayez dans un instant."); return; }
    if (postForm.accountId && !selectableAccountIds.has(Number(postForm.accountId))) {
      toast.error("Cette plateforme est retirée; l’ancienne publication reste conservée.");
      return;
    }
    const requiresApproval = postForm.status === "scheduled" && usageQuery.data?.effective_plan_code === "business";
    setPostSaving(true);
    const { data: insertedPost, error } = await supabase.from("posts").insert({
      workspace_id: workspaceId, title: postForm.title.trim(), social_account_id: postForm.accountId ? Number(postForm.accountId) : null,
      media_id: postForm.mediaId ? Number(postForm.mediaId) : null, caption: postForm.caption, hashtags: postForm.hashtags, cta: postForm.cta,
      status: requiresApproval ? "draft" : postForm.status, scheduled_at: requiresApproval ? null : postForm.status === "scheduled" ? new Date(postForm.scheduledAt).toISOString() : null,
      assigned_to: null, created_by: user?.id ?? null,
    }).select("id").maybeSingle();
    setPostSaving(false);
    if (error) { toast.error(error.message.includes("schedule") || error.message.includes("permission") ? "Vous n’avez pas la permission de programmer ce contenu." : error.message); return; }
    if (!insertedPost) { toast.error("TrafficFlow n’a pas confirmé l’enregistrement du brouillon."); return; }
    if (requiresApproval) {
      try {
        await submitApproval.mutateAsync({ workspaceId, postId: insertedPost.id, scheduledAt: new Date(postForm.scheduledAt).toISOString() });
        toast.success("Brouillon soumis à l’approbation avant programmation");
      } catch { setPostSaving(false); await refreshSnapshotOnly(); return; }
    } else toast.success(postForm.status === "scheduled" ? "Programmation enregistrée" : "Brouillon enregistré");
    setPostModal(false);
    setPostForm({ title: "", accountId: "", mediaId: "", caption: "", hashtags: "", cta: "", status: "draft", scheduledAt: toLocalDateTime(new Date(Date.now() + 86400000)) });
    await refreshSnapshotOnly();
  }
  async function deletePost(id: number) {
    if (!workspaceId || !window.confirm("Supprimer cette publication ?")) return;
    setPostDeleteBusy(true); const { error } = await supabase.from("posts").delete().eq("workspace_id", workspaceId).eq("id", id); setPostDeleteBusy(false);
    if (error) toast.error(error.message); else { toast.success("Publication supprimée"); await refreshSnapshotOnly(); }
  }
  async function handleUpload(event: ChangeEvent<HTMLInputElement>): Promise<number | null> {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file || !workspaceId || !user) return null;
    const validation = validateMediaFile(file);
    if (validation) { toast.error(validation); input.value = ""; return null; }
    setUploading(true); setUploadProgress(0); setUploadLabel(file.name);
    let path: string | null = null;
    try {
      path = await uploadMediaResumable(file, workspaceId, user.id, setUploadProgress);
      const { data: insertedMedia, error } = await supabase.from("media").insert({
        workspace_id: workspaceId,
        title: file.name.replace(/\.[^.]+$/, "").slice(0, 240),
        media_type: file.type.startsWith("video/") ? "video" : "image",
        storage_path: path,
        byte_size: file.size,
        mime_type: file.type,
        original_name: file.name.slice(0, 240),
        created_by: user.id,
      }).select("id").single();
      if (error || !insertedMedia) {
        await supabase.storage.from("trafficflow-media").remove([path]);
        throw error ?? new Error("TrafficFlow n’a pas confirmé l’enregistrement du média.");
      }
      toast.success("Média ajouté au Workspace");
      await refreshSnapshotOnly();
      return insertedMedia.id;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Échec du téléversement. Réessayez.");
      return null;
    } finally {
      setUploading(false); setUploadLabel(""); setUploadProgress(0); input.value = "";
    }
  }
  async function handleComposeMediaUpload(event: ChangeEvent<HTMLInputElement>) {
    const mediaId = await handleUpload(event);
    if (mediaId !== null) setPostForm(current => ({ ...current, mediaId: String(mediaId) }));
  }
  async function updateMediaTags(id: number, current: string) {
    const tags = window.prompt("Tags séparés par des virgules", current); if (tags === null) return;
    const { error } = await supabase.from("media").update({ tags: tags.slice(0, 1000) }).eq("workspace_id", workspaceId).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Tags mis à jour · historique conservé"); await refreshSnapshotOnly(); }
  }
  async function updateMediaFolder(id: number, folderId: string) {
    const { error } = await supabase.from("media").update({ folder_id: folderId === "none" ? null : folderId }).eq("workspace_id", workspaceId).eq("id", id);
    if (error) toast.error(error.message); else await refreshSnapshotOnly();
  }
  async function linkMediaToAccount(mediaId: number, accountId: string) {
    if (!accountId) return; setMediaLinkBusy(true);
    const link = mediaLinksForLibrary.find(row => row.media_id === mediaId && String(row.social_account_id) === accountId);
    const result = link
      ? await supabase.from("media_account_links").delete().eq("workspace_id", workspaceId).eq("media_id", mediaId).eq("social_account_id", Number(accountId))
      : await supabase.from("media_account_links").insert({ workspace_id: workspaceId, media_id: mediaId, social_account_id: Number(accountId), linked_by: user?.id ?? null });
    setMediaLinkBusy(false);
    if (result.error) toast.error(result.error.message); else { toast.success(link ? "Compte retiré" : "Contenu lié au compte"); setMediaLinks(prev => ({ ...prev, [mediaId]: "" })); await refreshSnapshotOnly(); }
  }
  async function removeMedia(id: number) {
    if (linkPageMediaIds === null) { toast.error("Les références des Link Pages ne sont pas vérifiées; suppression verrouillée."); return; }
    const item = snapshot.media.find(row => row.id === id); if (!item) return;
    const usedByPost = snapshot.posts.some(post => post.media_id === id);
    if (usedByPost || linkPageMediaIds.includes(id)) { toast.error("Ce média est utilisé par une publication ou une Link Page et ne peut pas être supprimé."); return; }
    if (!window.confirm(`Retirer « ${item.title} » du Workspace ?`)) return;
    const { error } = await supabase.from("media").delete().eq("workspace_id", workspaceId).eq("id", id);
    if (error) toast.error(error.message.includes("media_in_use") ? "Ce média est utilisé par une publication ou une Link Page." : error.message);
    else {
      if (item.storage_path) {
        const storageResult = await supabase.storage.from("trafficflow-media").remove([item.storage_path]);
        if (storageResult.error) toast.error(`Média retiré de la bibliothèque, mais le fichier Storage reste à nettoyer : ${storageResult.error.message}`);
        else toast.success("Média retiré");
      } else toast.success("Média retiré");
      await refreshSnapshotOnly();
    }
  }
  async function removeMediaMany(ids: number[]) {
    if (linkPageMediaIds === null) { toast.error("Les références des Link Pages ne sont pas vérifiées; suppression verrouillée."); return; }
    const items = snapshot.media.filter(item => ids.includes(item.id));
    const safeItems = items.filter(item => !snapshot.posts.some(post => post.media_id === item.id) && !linkPageMediaIds.includes(item.id));
    if (!safeItems.length) { toast.error("Aucun média non utilisé à supprimer."); return; }
    let removed = 0;
    for (const item of safeItems) {
      const { error } = await supabase.from("media").delete().eq("workspace_id", workspaceId).eq("id", item.id);
      if (error) { toast.error(error.message.includes("media_in_use") ? `« ${item.title} » est encore référencé et a été conservé.` : error.message); continue; }
      if (item.storage_path) {
        const storageResult = await supabase.storage.from("trafficflow-media").remove([item.storage_path]);
        if (storageResult.error) toast.error(`Média supprimé de la bibliothèque, mais le fichier Storage reste à nettoyer : ${storageResult.error.message}`);
      }
      removed += 1;
    }
    if (removed) { toast.success(`${removed} média(s) supprimé(s)`); await refreshSnapshotOnly(); }
  }
  function submitAssistant() {
    const accountId = Number(assistantAccount || accounts[0]?.id);
    if (!accountId) return toast.error("Ajoutez d’abord un compte social.");
    if (!assistantBrief.trim()) return toast.error("Décrivez le contenu à préparer.");
    generateCaption.mutate({ workspaceId, accountId, brief: assistantBrief, task: assistantTask });
  }
  function saveAssistantSettings() {
    const accountId = Number(assistantAccount || accounts[0]?.id); if (!accountId) return toast.error("Ajoutez d’abord un compte social.");
    saveAssistant.mutate({ workspaceId, accountId, ...assistantSettings });
  }
  function createWorkspace(event: FormEvent) { event.preventDefault(); workspaceCreate.mutate({ name: newWorkspaceName }); }
  async function saveNewPassword(event: FormEvent) {
    event.preventDefault(); setPasswordSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPasswordSaving(false);
    if (error) { toast.error(error.message); return; }
    const url = new URL(window.location.href); url.hash = ""; window.history.replaceState({}, "", url.pathname + url.search);
    setPasswordRecovery(false); setNewPassword(""); toast.success("Mot de passe mis à jour");
  }

  if (loading) return <div className="tf-loading"><Loader2 className="spin" size={22} /><span>Préparation de votre espace…</span></div>;
  if (!isAuthenticated) return <AuthGate inviteToken={inviteToken} />;
  if (workspacesQuery.isLoading) return <div className="tf-loading"><Loader2 className="spin" size={22} /><span>Chargement de vos Workspaces…</span></div>;
  if (workspacesQuery.error) return <main className="tf-login"><div className="login-card"><BrandMark large /><h1>Workspace inaccessible</h1><p>{workspacesQuery.error.message}</p><button className="btn-primary" onClick={() => void workspacesQuery.refetch()}>Réessayer</button><button className="btn-quiet" onClick={() => void logout()}>Se déconnecter</button></div></main>;
  if (!workspace) return <main className="tf-login"><div className="login-card tf-auth-card"><BrandMark large /><div className="eyebrow">TRAFFICFLOW · WORKSPACE</div><h1>Votre espace.<br /><span>Vos règles.</span></h1><p>Créez un Workspace sécurisé, privé par défaut et prêt à accueillir votre équipe.</p><form onSubmit={createWorkspace} className="tf-auth-form"><label>Nom du Workspace<input required minLength={1} maxLength={100} value={newWorkspaceName} onChange={e => setNewWorkspaceName(e.target.value)} placeholder={`${user?.name || "Mon espace"} · Studio`} /></label><button className="btn-primary" disabled={workspaceCreate.isPending}>{workspaceCreate.isPending && <Loader2 className="spin" size={15} />}Créer mon Workspace <ArrowRight size={15} /></button></form><div className="login-foot"><ShieldCheck size={14} /> Supabase Auth · Row Level Security</div><button className="tf-auth-switch" onClick={() => void logout()}>Se déconnecter</button></div></main>;

  const groups = ["ESPACE", "CRÉATION", "ENGAGEMENT", "INTELLIGENCE", "GESTION"];
  const displayAccountRows = accounts.filter(row => (platformFilter === "Toutes les plateformes" || row.platform === platformFilter) && `${row.displayName} ${row.handle}`.toLowerCase().includes(accountSearch.toLowerCase()));
  const displayPostRows = postRows.filter(row => postRowFilter === "Toutes" || row.post.status === postRowFilter);
  const unread = snapshot.notifications.filter(row => !row.read_at && (!row.user_id || row.user_id === user?.id)).length;
  const mediaUploadAction = <label className={`btn-primary upload-button ${uploading ? "disabled" : ""}`}><Upload size={15} />{uploading ? "Envoi…" : "Importer un média"}<input hidden type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={handleUpload} disabled={uploading} /></label>;
  const openNewPost = (mediaId?: number) => {
    setPostForm(current => ({ ...current, mediaId: mediaId ? String(mediaId) : current.mediaId }));
    setPostModal(true);
  };
  const refreshView = () => { void refreshSnapshotOnly(); void workspacesQuery.refetch(); };

  return <div className={`tf-shell ${sidebarCollapsed ? "nav-collapsed" : ""}`}>
    {mobileNavOpen && <button aria-label="Fermer la navigation" className="nav-backdrop" onClick={() => setMobileNavOpen(false)} />}
    <aside className={`tf-sidebar ${mobileNavOpen ? "is-open" : ""}`}>
      <div className="brand-row"><BrandMark /><span className="brand-word">traffic<span>flow</span></span><button type="button" className="sidebar-collapse-toggle" aria-label={sidebarCollapsed ? "Développer la barre latérale" : "Réduire la barre latérale"} aria-expanded={!sidebarCollapsed} aria-controls="trafficflow-feature-navigation" title={sidebarCollapsed ? "Développer la barre latérale" : "Réduire la barre latérale"} onClick={() => setSidebarCollapsed(value => !value)}>{sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}</button><button className="mobile-close" aria-label="Fermer" onClick={() => setMobileNavOpen(false)}><X size={17} /></button></div>
      <button className="workspace-switch" aria-label={`Workspace actuel : ${workspace.workspace_name}. Ouvrir la liste des Workspaces`} title={workspace.workspace_name} aria-expanded={workspaceMenuOpen} onClick={() => setWorkspaceMenuOpen(open => !open)}><span className="workspace-avatar">{workspace.workspace_name.slice(0,1).toUpperCase()}</span><span className="workspace-label"><b>{workspace.workspace_name}</b><small>{workspace.role === "owner" ? "Propriétaire" : workspace.role}</small></span><ChevronDown size={15} /></button>
      {workspaceMenuOpen && <div className="tf-workspace-menu">{workspaces.map(item => <button key={item.workspace_id} className={item.workspace_id === workspaceId ? "selected" : ""} onClick={() => { setSelectedWorkspaceId(item.workspace_id); localStorage.setItem("trafficflow-workspace", item.workspace_id); setWorkspaceMenuOpen(false); }}><span>{item.workspace_name}</span><small>{item.role}</small></button>)}<button onClick={() => { setWorkspaceCreateOpen(true); setWorkspaceMenuOpen(false); }}><Plus size={14} /><span>Nouveau Workspace</span></button></div>}

      <div className="side-nav" id="trafficflow-feature-navigation">{groups.map(group => <div key={group} className="nav-group">{navigation.some(item => item.group === group && isNavigationVisible(mode, item.id)) && <div className="nav-caption">{group}</div>}{navigation.filter(item => item.group === group && isNavigationVisible(mode, item.id) && (!globalSearch || item.label.toLowerCase().includes(globalSearch.toLowerCase()))).map(item => <button key={item.id} title={sidebarCollapsed ? item.label : undefined} aria-label={item.id === "notifications" && unread > 0 ? `${item.label}, ${unread} non lue(s)` : item.label} onClick={() => go(item.id)} className={`nav-item ${view === item.id ? "selected" : ""}`}><item.icon size={17} strokeWidth={1.8} /><span>{item.label}</span>{item.id === "notifications" && unread > 0 && <i className="nav-count">{unread}</i>}</button>)}</div>)}</div>
      <div className="sidebar-bottom"><div className="connected-status"><span className="live-dot" /><span>RLS actif · données isolées</span><Check size={14} /></div><div className="sidebar-user"><div className="user-avatar">{(user?.name || "U").slice(0,1).toUpperCase()}</div><div className="user-meta"><b>{user?.name || "Utilisateur"}</b><small>{user?.email || "Compte"}</small></div><button className="icon-button" title="Déconnexion" onClick={() => void logout()}><LogOut size={16} /></button></div></div>
    </aside>
      <main className="tf-main"><header className="topbar"><div className="topbar-left"><button className="mobile-menu icon-button" aria-label="Ouvrir le menu" onClick={() => setMobileNavOpen(true)}><Menu size={20} /></button><div className="breadcrumbs"><span>TrafficFlow</span><ChevronRight size={13} /><b>{activeNav.label}</b></div></div><div className="topbar-actions"><label className="global-search"><Search size={15} /><input aria-label="Recherche navigation" value={globalSearch} onChange={e => setGlobalSearch(e.target.value)} placeholder="Rechercher une vue…" /><kbd><Command size={11} /> K</kbd></label><label className="tf-mode-top-label"><span>Votre expérience</span><select aria-label="Votre expérience TrafficFlow" value={mode} onChange={event => { const next = event.target.value as AppMode; setMode(next); if (!isNavigationVisible(next, view)) setLocation("/dashboard"); }}>{APP_MODES.map(item => <option key={item} value={item}>{APP_MODE_DETAILS[item].label}</option>)}</select></label><button className="top-icon" title={theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre"} onClick={() => toggleTheme?.()}>{theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}</button><button className="top-icon" title="Centre d’aide" onClick={() => setHelpOpen(true)} aria-label="Ouvrir le centre d’aide" aria-expanded={helpOpen}><CircleHelp size={18} /></button><button className="top-icon notif-icon" title="Notifications" onClick={() => go("notifications")}><Bell size={18} />{unread > 0 && <i />}</button><div className="top-avatar">{(user?.name || "U").slice(0,1).toUpperCase()}</div></div></header>
      <div className="page-body">
        {snapshot.errors.length > 0 && <div className="tf-info-banner"><ShieldCheck size={15} /><span>Certains panneaux n’ont pas pu être chargés via RLS : {snapshot.errors.slice(0,2).join(" · ")}</span><button className="tf-text-button" onClick={refreshView}>Réessayer</button></div>}
        {snapshotLoading && <div className="tf-loading-inline"><Loader2 className="spin" size={15} /> Synchronisation du Workspace…</div>}
        {view === "dashboard" && mode === "simple" && <ModeHome accountCount={selectableAccounts.length} draftCount={contentPosts.filter(row => row.status === "draft").length} scheduledCount={summary.scheduledPosts} onNavigate={go} onNewDraft={openNewPost} />}
        {view === "dashboard" && mode !== "simple" && <DashboardViewV2 workspace={workspace} userName={user?.name || "créateur"} snapshot={activeSnapshot} accounts={selectableAccounts} posts={contentPosts} onAddAccount={() => setAccountModal(true)} onNewPost={openNewPost} onNavigate={go} onRefresh={refreshView} />}
        {view === "accounts" && <AccountsView accounts={displayAccountRows} workspaceName={workspace?.workspace_name ?? "Workspace"} loading={snapshotLoading} search={accountSearch} setSearch={setAccountSearch} platformFilter={platformFilter} setPlatformFilter={setPlatformFilter} onAdd={() => setAccountModal(true)} onToggle={(id, active) => toggleAccount.mutate({ workspaceId, id, active })} onAssistant={id => { setAssistantAccount(String(id)); go("assistants"); }} onDetails={id => setSelectedAccountId(id)} onConnect={(id, platform) => void startSocialOAuth(id, platform)} connectBusyId={oauthBusyAccountId} canConnectAccount={id => canConnectSocialAccount(workspace, snapshot, user?.id ?? "", id)} onRemove={id => { if (window.confirm("Retirer ce compte du Workspace ? Ses publications garderont leur historique.")) removeAccount.mutate({ workspaceId, id }); }} />}
        {view === "content" && <>
          <SectionHeading eyebrow="STUDIO DE CRÉATION · WORKSPACE" title="Bibliothèque de contenus" subtitle="Dossiers, tags, liens aux comptes et versions — fichiers privés Supabase." action={mediaUploadAction} />
          {uploading && <div className="tf-upload-progress" role="status"><span>{uploadLabel || "Import en cours"}</span><span>{uploadProgress}%</span><i><b style={{ width: `${uploadProgress}%` }} /></i></div>}
          <LibraryControls workspaceId={workspaceId} snapshot={activeSnapshot} folder={libraryFolder} setFolder={setLibraryFolder} account={libraryAccount} setAccount={setLibraryAccount} creator={libraryCreator} setCreator={setLibraryCreator} type={libraryType} setType={setLibraryType} onRefresh={refreshView} />
          <div className="toolbar"><label className="filter-search"><Search size={15} /><input value={contentSearch} onChange={e => setContentSearch(e.target.value)} placeholder="Rechercher un média ou un tag…" /></label><span className="toolbar-count">{filteredMedia.length} média{filteredMedia.length === 1 ? "" : "s"}</span></div>
          <MediaLibraryGrid media={filteredMedia} accounts={selectableAccounts as unknown as WorkspaceSnapshot["accounts"]} folders={snapshot.folders} posts={contentPosts} mediaLinks={mediaLinksForLibrary} referencedMediaIds={linkPageMediaIds ?? []} usageKnown={linkPageMediaIds !== null} pending={mediaLinkBusy} onDelete={id => void removeMedia(id)} onDeleteMany={ids => void removeMediaMany(ids)} onUpdateTags={(id, tags) => void updateMediaTags(id, tags)} onUpdateFolder={(id, folder) => void updateMediaFolder(id, folder)} onLinkAccount={(id, accountId) => void linkMediaToAccount(id, accountId)} onCompose={id => openNewPost(id)} />
          <div className="content-tip"><div><Sparkles size={17} /><b>Vos médias restent disponibles pendant la préparation.</b></div><span>Envoi reprenable jusqu’à 100 Mo par fichier · JPG, PNG, WebP, MP4, WebM. Les quotas globaux par forfait restent à définir côté produit.</span><button className="text-action" onClick={() => openNewPost()}>Créer une publication <ArrowRight size={14} /></button></div>
        </>}
        {view === "calendar" && <CalendarV2View posts={contentPosts} accounts={activeSnapshot.accounts} members={snapshot.members} profiles={snapshot.profiles} month={calendarMonth} setMonth={setCalendarMonth} onNew={openNewPost} />}
        {view === "posts" && <PostsView rows={displayPostRows} filter={postRowFilter} setFilter={setPostRowFilter} accounts={accountById} loading={snapshotLoading || postDeleteBusy} onNew={openNewPost} onDelete={id => void deletePost(id)} />}
        {view === "interactions" && <InteractionsView accounts={selectableAccounts} onAccounts={() => go("accounts")} />}
        {view === "assistants" && <AssistantView accounts={selectableAccounts} assistants={assistants.map(row=>({socialAccountId:row.social_account_id,tone:row.tone,language:row.language,style:row.style,audience:row.audience,rules:row.rules,permission:row.permission}))} selected={assistantAccount} setSelected={setAssistantAccount} brief={assistantBrief} setBrief={setAssistantBrief} task={assistantTask} setTask={setAssistantTask} providerStatus={aiProviderStatus.data} result={assistantResult} setResult={setAssistantResult} loading={generateCaption.isPending} settingsOpen={assistantSettingsOpen} setSettingsOpen={setAssistantSettingsOpen} settings={assistantSettings} setSettings={setAssistantSettings} activeAssistant={activeAssistant ? {socialAccountId:activeAssistant.social_account_id,tone:activeAssistant.tone,language:activeAssistant.language,style:activeAssistant.style,audience:activeAssistant.audience,rules:activeAssistant.rules,permission:activeAssistant.permission} : undefined} onGenerate={submitAssistant} onSaveSettings={saveAssistantSettings} onUseResult={() => { setPostForm(old => ({...old,title:assistantBrief.slice(0,80)||"Nouvelle publication",accountId:assistantAccount||String(selectableAccounts[0]?.id??""),caption:assistantResult,status:"draft"})); setPostModal(true); }} />}
        {view === "analytics" && <AnalyticsView analytics={analytics} accounts={selectableAccounts} snapshots={snapshot.analyticsSnapshots} />}
        {view === "intelligence" && <IntelligenceView snapshot={activeSnapshot} />}
        {view === "automations" && <AutomationV2View workspaceId={workspaceId} snapshot={activeSnapshot} canManage={canManageTasks} onRefresh={refreshView} />}
        {view === "team" && <TeamView workspace={workspace} snapshot={activeSnapshot} canManage={canManage} canManageTasks={canManageTasks} currentUserId={user?.id ?? ""} onRefresh={refreshView} />}
        {view === "business" && <BusinessView snapshot={activeSnapshot} workspaceId={workspaceId} effectivePlan={usageQuery.data?.effective_plan_code ?? null} canDecide={["owner", "admin", "manager"].includes(workspace?.role ?? "")} currentUserId={user?.id ?? ""} onRefresh={refreshView} onOpenTeam={() => go("team")} onOpenPosts={() => go("posts")} />}
        {view === "notifications" && <NotificationsV2View snapshot={snapshot} userId={user?.id ?? ""} onRefresh={refreshView} />}
        {view === "billing" && <SubscriptionView workspace={workspace} snapshot={snapshot} onRefresh={refreshView} />}
        {view === "settings" && <WorkspaceSettingsView workspace={workspace} user={{id:user?.id??"",name:user?.name??null,email:user?.email??null}} onRefresh={refreshView} onLogout={() => void logout()} />}
      </div>
      <footer className="page-footer"><span>TrafficFlow <b>·</b> Un cockpit social cloisonné par Workspace.</span><span><span className="live-dot" /> Supabase Auth & RLS</span></footer>
    </main>
    <HelpCenter open={helpOpen} onOpenChange={setHelpOpen} currentView={view} onNavigate={target => { go(target); setHelpOpen(false); }} />
    {accountModal && <Modal title="Ajouter un compte social" eyebrow="WORKSPACE · NOUVEAU COMPTE" onClose={() => setAccountModal(false)}><form onSubmit={submitAccount} className="modal-form"><p className="form-intro">Étape 1 : ajoutez la fiche du profil. Étape 2 : ouvrez sa carte et choisissez « Connecter avec … » pour autoriser l’application officielle. Les identifiants développeur et l’URL de retour doivent déjà être configurés côté serveur.</p><label>Plateforme<select value={accountForm.platform} onChange={e => setAccountForm({...accountForm,platform:e.target.value as Platform})}>{accountCreationPlatforms.map(item=><option key={item}>{item}</option>)}</select></label><label>Nom du compte<input required minLength={2} maxLength={160} value={accountForm.displayName} onChange={e=>setAccountForm({...accountForm,displayName:e.target.value})} placeholder="Ex. Atelier Nord" /></label><label>Identifiant<input required minLength={2} maxLength={120} value={accountForm.handle} onChange={e=>setAccountForm({...accountForm,handle:e.target.value})} placeholder="@votrenom" /></label><label>Niche / secteur<input maxLength={120} value={accountForm.niche} onChange={e=>setAccountForm({...accountForm,niche:e.target.value})} placeholder="Cuisine, design…" /></label><div className="secure-note"><ShieldCheck size={15} />Cette action enregistre seulement la fiche dans le Workspace. Elle ne demande aucun mot de passe et ne simule pas une connexion. Utilisez ensuite le bouton « Connecter avec {accountForm.platform} » sur sa carte.</div><div className="modal-actions"><button type="button" className="btn-quiet" onClick={()=>setAccountModal(false)}>Annuler</button><button className="btn-primary" disabled={addAccount.isPending}>{addAccount.isPending&&<Loader2 className="spin" size={14}/>}Ajouter le profil <ArrowRight size={14}/></button></div></form></Modal>}
    {selectedAccountId !== null && (() => { const account = accounts.find(row => row.id === selectedAccountId); if (!account) return null; return <Modal title={account.displayName} eyebrow="COMPTE SOCIAL · DÉTAILS" onClose={() => setSelectedAccountId(null)}><div className="modal-form"><div className="account-detail-hero"><PlatformMark platform={account.platform} size="lg" /><div><h3>{account.displayName}</h3><p>{account.handle} · {isRetiredSocialPlatform(account.platform) ? "Plateforme retirée" : account.platform}</p></div></div><div className="account-detail-grid"><div><span>Workspace associé</span><b>{workspace?.workspace_name ?? "Workspace"}</b></div>{!isRetiredSocialPlatform(account.platform) && <><div><span>Statut du profil</span><b>{account.isActive ? "Actif" : "En pause"}</b></div><div><span>Statut connexion</span><b>{account.connectionStatus}</b></div></>}<div><span>Ajouté le</span><b>{dateLabel(account.connectedAt, { day: "numeric", month: "long", year: "numeric" })}</b></div></div>{isRetiredSocialPlatform(account.platform) ? <div className="secure-note"><ShieldCheck size={15} />Plateforme retirée. Cette fiche est conservée à titre historique; ses statistiques et options de connexion ne sont plus affichées.</div> : <div className="secure-note"><ShieldCheck size={15} />Vous devrez autoriser {account.platform} dans sa fenêtre officielle. La connexion dépend aussi des identifiants serveur, de l’URL de retour exacte et des permissions du Workspace.</div>}<div className="modal-actions"><button className="btn-quiet" onClick={() => setSelectedAccountId(null)}>Fermer</button>{!isRetiredSocialPlatform(account.platform) && <button className="btn-primary" disabled={oauthBusyAccountId === account.id || !canConnectSocialAccount(workspace, snapshot, user?.id ?? "", account.id)} onClick={() => void startSocialOAuth(account.id, account.platform)}>{oauthBusyAccountId === account.id ? <Loader2 className="spin" size={14} /> : <Link2 size={14} />}Connecter avec {account.platform} <ArrowRight size={14} /></button>}</div></div></Modal>; })()}
    {postModal && <Modal title="Préparer une publication" eyebrow="WORKSPACE · COMPOSER" onClose={()=>setPostModal(false)} wide><form onSubmit={submitPost} className="modal-form compose-form"><p className="form-intro">Les brouillons et dates sont enregistrés. L’envoi aux réseaux nécessite encore les API officielles correspondantes.</p><div className="form-grid"><label>Titre<input required maxLength={240} value={postForm.title} onChange={e=>setPostForm({...postForm,title:e.target.value})} placeholder="Nom de votre publication" /></label><label>Compte<select value={postForm.accountId} onChange={e=>setPostForm({...postForm,accountId:e.target.value})}><option value="">Choisir un compte…</option>{selectableAccounts.map(a=><option value={a.id} key={a.id}>{a.platform} · {a.handle}</option>)}</select></label></div><label>Légende<textarea rows={5} maxLength={10000} value={postForm.caption} onChange={e=>setPostForm({...postForm,caption:e.target.value})} placeholder="Votre accroche et votre contenu…" /></label><div className="form-grid"><label>Hashtags<input value={postForm.hashtags} onChange={e=>setPostForm({...postForm,hashtags:e.target.value})} placeholder="#création #inspiration" /></label><label>Appel à l’action<input value={postForm.cta} onChange={e=>setPostForm({...postForm,cta:e.target.value})} placeholder="Enregistre ce post…" /></label></div><div className="form-grid"><label>Média de la bibliothèque<select value={postForm.mediaId} onChange={e=>setPostForm({...postForm,mediaId:e.target.value})}><option value="">Aucun média</option>{mediaItems.map(m=><option value={m.id} key={m.id}>{m.title}</option>)}</select></label><label>Statut<select value={postForm.status} onChange={e=>setPostForm({...postForm,status:e.target.value as "draft"|"scheduled"})}><option value="draft">Brouillon</option><option value="scheduled">Programmé</option></select></label></div><label className={`btn-secondary upload-button tf-compose-upload ${uploading ? "disabled" : ""}`}><Upload size={15} />{uploading ? `Import en cours · ${uploadProgress}%` : "Importer depuis mon appareil"}<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={handleComposeMediaUpload} disabled={uploading} aria-label="Importer un média depuis cet appareil" hidden /></label>{uploading && <div className="tf-compose-upload-progress" role="status">{uploadLabel || "Téléversement du média"} · {uploadProgress}%</div>}{postForm.mediaId && (() => { const selectedMedia = snapshot.media.find(item => String(item.id) === postForm.mediaId); return selectedMedia ? <div className="tf-compose-media-preview">{selectedMedia.display_url ? selectedMedia.media_type === "video" ? <video src={selectedMedia.display_url} controls playsInline preload="metadata" /> : <img src={selectedMedia.display_url} alt={selectedMedia.title} /> : <span>Aperçu temporairement indisponible</span>}<div><b>{selectedMedia.title}</b><small>{selectedMedia.mime_type ?? selectedMedia.media_type}</small><button type="button" className="tf-text-button" onClick={() => setPostForm({...postForm,mediaId:""})}>Retirer le média</button></div></div> : null; })()}{postForm.status === "scheduled" && <label>Date et heure<input type="datetime-local" required value={postForm.scheduledAt} onChange={e=>setPostForm({...postForm,scheduledAt:e.target.value})} /></label>}<div className="secure-note"><Clock3 size={15}/> Les horaires sont enregistrés en UTC et affichés selon votre fuseau horaire.</div><div className="modal-actions"><button type="button" className="btn-quiet" onClick={()=>setPostModal(false)}>Annuler</button><button className="btn-primary" disabled={postSaving || uploading}>{postSaving&&<Loader2 className="spin" size={15}/>}Enregistrer {postForm.status === "scheduled" ? "la programmation" : "le brouillon"}<ArrowRight size={14}/></button></div></form></Modal>}
    {workspaceCreateOpen && <Modal title="Créer un Workspace" eyebrow="NOUVEL ESPACE" onClose={()=>setWorkspaceCreateOpen(false)}><form className="modal-form" onSubmit={createWorkspace}><p className="form-intro">Chaque Workspace a ses propres membres, comptes, contenus et limites Starter.</p><label>Nom du Workspace<input autoFocus required minLength={1} maxLength={100} value={newWorkspaceName} onChange={e=>setNewWorkspaceName(e.target.value)} placeholder="Mon studio" /></label><div className="secure-note"><ShieldCheck size={15}/> Un essai Starter de 14 jours est créé; aucun paiement ne sera réalisé.</div><div className="modal-actions"><button type="button" className="btn-quiet" onClick={()=>setWorkspaceCreateOpen(false)}>Annuler</button><button className="btn-primary" disabled={workspaceCreate.isPending}>Créer le Workspace <ArrowRight size={14}/></button></div></form></Modal>}
    {passwordRecovery && <Modal title="Choisir un nouveau mot de passe" eyebrow="SÉCURITÉ · RÉCUPÉRATION" onClose={()=>setPasswordRecovery(false)}><form className="modal-form" onSubmit={saveNewPassword}><p className="form-intro">Choisissez un nouveau mot de passe pour votre compte Supabase Auth.</p><label>Nouveau mot de passe<input type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={newPassword} onChange={event=>setNewPassword(event.target.value)} /></label><div className="modal-actions"><button className="btn-primary" disabled={passwordSaving}>{passwordSaving&&<Loader2 className="spin" size={14}/>}Enregistrer le mot de passe</button></div></form></Modal>}
  </div>;
}

function DashboardViewV2({workspace,userName,snapshot,accounts,posts,onAddAccount,onNewPost,onNavigate,onRefresh}:{workspace:TrafficWorkspace;userName:string;snapshot:WorkspaceSnapshot;accounts:{id:number;displayName:string;handle:string;platform:string;niche:string;followers:number;isActive:boolean;connectionStatus:string;engagementRate:string}[];posts:WorkspaceSnapshot["posts"];onAddAccount:()=>void;onNewPost:()=>void;onNavigate:(view:View)=>void;onRefresh:()=>void}){
  const scheduled=posts.filter(post=>post.status==="scheduled").sort((a,b)=>String(a.scheduled_at).localeCompare(String(b.scheduled_at)));
  const followers=accounts.reduce((sum,row)=>sum+Number(row.followers||0),0);
  const engagement=accounts.length?accounts.reduce((sum,row)=>sum+Number(row.engagementRate||0),0)/accounts.length:0;
  const today=new Intl.DateTimeFormat("fr-FR",{weekday:"long",day:"numeric",month:"long"}).format(new Date()).toLocaleUpperCase("fr-FR");
  return <><SectionHeading eyebrow={`${today} · ${workspace.workspace_name.toUpperCase()}`} title={`Bonjour, ${userName.split(" ")[0]}.`} subtitle="Voici l’activité réellement enregistrée dans votre Workspace." action={<button className="btn-primary" onClick={onNewPost}><Plus size={15}/> Nouvelle publication</button>} />
    <div className="welcome-strip"><div className="welcome-icon"><Sparkles size={18}/></div><div><b>{workspace.plan_code.toUpperCase()} · {workspace.role === "owner" ? "Workspace propriétaire" : `Rôle ${workspace.role}`}</b><span>Comptes, contenus, tâches et autorisations réunis dans un espace isolé.</span></div><button onClick={onAddAccount}>Ajouter un compte <ArrowRight size={14}/></button></div>
    <div className="metrics-grid"><MetricCard title="Comptes sociaux" value={String(accounts.length)} detail={`${accounts.filter(row=>row.isActive).length} profil(s) actif(s)`} icon={Users} color="violet"/><MetricCard title="Abonnés de référence" value={formatCount(followers)} detail="Valeurs saisies, non synchronisées en direct" icon={Activity} color="mint"/><MetricCard title="Publications programmées" value={String(posts.filter(row=>row.status==="scheduled").length)} detail="Traitées par le worker après OAuth" icon={CalendarDays} color="amber"/><MetricCard title="Engagement déclaré" value={`${engagement.toFixed(1)}%`} detail="Valeurs de référence des profils" icon={Sparkles} color="blue"/></div>
    <div className="tf-dashboard-panels"><section className="panel tf-dashboard-panel"><div className="tf-panel-title"><div><h2>Calendrier à venir</h2><p>{scheduled.length} publication(s) enregistrée(s)</p></div><button className="text-action" onClick={()=>onNavigate("calendar")}>Ouvrir le calendrier <ArrowRight size={14}/></button></div>{scheduled.slice(0,5).map(post=><div className="tf-dashboard-post" key={post.id}><span className="tf-dashboard-date">{post.scheduled_at?new Date(post.scheduled_at).toLocaleDateString("fr-FR",{day:"2-digit",month:"short"}):"—"}</span><span><b>{post.title}</b><small>{accounts.find(a=>a.id===post.social_account_id)?.handle??"Sans compte"} · {post.scheduled_at?new Date(post.scheduled_at).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}):""}</small></span><StatusPill status={post.status}/></div>)}{!scheduled.length&&<div className="tf-dashboard-empty"><CalendarDays size={23}/><b>Votre calendrier est libre</b><span>Les publications programmées apparaîtront ici, sans prétendre les avoir envoyées.</span><button className="btn-secondary" onClick={onNewPost}><Plus size={14}/> Planifier</button></div>}</section>
    <section className="panel tf-dashboard-panel"><div className="tf-panel-title"><div><h2>État du Workspace</h2><p>Utilisation par rapport aux limites du plan</p></div><button className="icon-button" onClick={onRefresh} title="Actualiser"><MoreHorizontal size={18}/></button></div>{[["Comptes sociaux",snapshot.usage?.social_accounts_used??accounts.length,snapshot.usage?.social_account_limit??3],["Membres actifs",snapshot.usage?.members_used??snapshot.members.filter(m=>m.status==="active").length,snapshot.usage?.member_limit??1],["Link Pages",snapshot.usage?.link_pages_used??0,snapshot.usage?.link_page_limit??1],["Posts programmés",snapshot.usage?.scheduled_posts_used??snapshot.posts.filter(p=>p.status==="scheduled").length,snapshot.usage?.scheduled_post_limit??20],["Automatisations",snapshot.usage?.automations_used??snapshot.workflows.filter(w=>w.enabled).length,snapshot.usage?.automation_limit??0],["Messages IA ce mois",snapshot.usage?.ai_messages_used??0,snapshot.usage?.ai_message_limit??20]].map(([label,used,max])=><div className="tf-dashboard-meter" key={label as string}><div><span>{label}</span><b>{Number(used).toLocaleString("fr-FR")} / {Number(max).toLocaleString("fr-FR")}</b></div><i><em style={{width:`${max?Math.min(100,Number(used)/Number(max)*100):0}%`}}/></i></div>)}<button className="panel-footer-link" onClick={()=>onNavigate("billing")}>Voir les plans et limites <ArrowRight size={14}/></button></section>
    <section className="panel tf-dashboard-panel"><div className="tf-panel-title"><div><h2>Comptes du Workspace</h2><p>RLS filtre les profils selon vos affectations.</p></div><button className="text-action" onClick={()=>onNavigate("accounts")}>Gérer <ArrowRight size={14}/></button></div>{accounts.slice(0,5).map(account=><div className="tf-dashboard-account" key={account.id}><PlatformMark platform={account.platform}/><span><b>{account.displayName}</b><small>{account.handle}</small></span><StatusPill status={account.connectionStatus}/></div>)}{!accounts.length&&<div className="tf-dashboard-empty"><Users size={22}/><b>Aucun compte pour le moment</b><span>Ajoutez un profil; l’autorisation OAuth reste à configurer.</span><button className="btn-secondary" onClick={onAddAccount}><Plus size={14}/> Ajouter un compte</button></div>}</section>
    <section className="panel tf-dashboard-panel"><div className="tf-panel-title"><div><h2>Activité de l’équipe</h2><p>Notifications et tâches récentes visibles</p></div><button className="text-action" onClick={()=>onNavigate("team")}>Équipe <ArrowRight size={14}/></button></div>{snapshot.tasks.slice(0,4).map(task=><div className="tf-dashboard-post" key={task.id}><span className={`tf-task-status ${task.status}`}>{task.status==="done"?"OK":"TÂCHE"}</span><span><b>{task.title}</b><small>{task.due_at?`Échéance ${new Date(task.due_at).toLocaleDateString("fr-FR")}`:"Sans échéance"}</small></span><span className="tf-muted-small">{task.status==="done"?"Terminée":"En cours"}</span></div>)}{!snapshot.tasks.length&&<div className="tf-dashboard-empty"><CheckCircle2 size={21}/><b>Pas encore de tâches</b><span>Les tâches d’équipe s’afficheront ici lorsqu’elles seront créées.</span><button className="btn-secondary" onClick={()=>onNavigate("team")}><Users size={14}/> Équipe & VA</button></div>}</section></div>
    <div className="tf-info-banner"><ShieldCheck size={15}/><span>Les nombres « abonnés » et « engagement » viennent des valeurs enregistrées pour les profils; ils ne sont pas synchronisés en temps réel. Les données absentes ne sont pas simulées.</span></div>
  </>;
}


function DashboardView({ summary, accounts, postRows, onAddAccount, onNewPost, onNavigate }: { summary?: { totalAccounts: number; activeAccounts: number; scheduledPosts: number; publishedPosts: number; failedPosts: number; totalPosts: number; followers: number; engagementRate: number; recentPosts: { id: number; title: string; status: string; scheduledAt: Date | null }[] }; accounts: { id: number; displayName: string; handle: string; platform: string; niche: string; followers: number; isActive: boolean; connectionStatus: string; engagementRate: string }[]; postRows: { post: { id: number; title: string; status: string; scheduledAt: Date | null }; accountName: string | null; platform: string | null; handle: string | null }[]; onAddAccount: () => void; onNewPost: () => void; onNavigate: (view: View) => void }) {
  const todayLabel = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date()).toLocaleUpperCase("fr-FR");
  const metricCards = [
    { title: "Comptes sociaux", value: formatCount(summary?.totalAccounts ?? 0), detail: `${summary?.activeAccounts ?? 0} actif${summary?.activeAccounts === 1 ? "" : "s"}`, icon: Users, color: "violet", change: "+" },
    { title: "Abonnés cumulés", value: formatCount(summary?.followers ?? 0), detail: "sur tous vos profils", icon: Activity, color: "mint", change: "" },
    { title: "Publications prévues", value: formatCount(summary?.scheduledPosts ?? 0), detail: "dans votre calendrier", icon: CalendarDays, color: "amber", change: "" },
    { title: "Taux d’engagement", value: `${(summary?.engagementRate ?? 0).toFixed(1)}%`, detail: "moyenne des profils", icon: Sparkles, color: "blue", change: "" },
  ];
  const pending = (summary?.scheduledPosts ?? 0) + (summary?.publishedPosts ?? 0) + (summary?.failedPosts ?? 0);
  return <>
    <SectionHeading eyebrow={`${todayLabel} · VOTRE ESPACE`} title="Bonjour, créateur." subtitle="Voici ce qui se passe sur votre réseau aujourd’hui." action={<button className="btn-primary" onClick={onNewPost}><Plus size={16} /> Nouvelle publication</button>} />
    <div className="welcome-strip"><div className="welcome-icon"><Sparkles size={18} /></div><div><b>Votre prochain bon post commence ici.</b><span>Centralisez vos comptes, préparez des contenus et planifiez votre semaine en quelques minutes.</span></div><button onClick={onAddAccount}>Connecter un compte <ArrowRight size={15} /></button></div>
    <div className="metrics-grid">{metricCards.map(({ title, value, detail, icon: Icon, color }) => <div className="metric-card" key={title}><div className="metric-top"><span>{title}</span><span className={`metric-icon ${color}`}><Icon size={17} /></span></div><div className="metric-value">{value}</div><div className="metric-detail">{detail}</div><div className="metric-spark"><MiniBars values={title === "Comptes sociaux" ? [4, 8, 5, 12, 8, 16, 10, 21] : title === "Abonnés cumulés" ? [4, 6, 9, 7, 12, 15, 13, 19] : [6, 4, 9, 5, 11, 7, 13, 10]} accent /></div></div>)}</div>
    <div className="dashboard-grid"><div className="panel activity-panel"><div className="panel-heading"><div><h2>Votre activité</h2><p>Un aperçu de votre espace de publication</p></div><button className="text-action" onClick={() => onNavigate("analytics")}>Voir analytics <ArrowRight size={14} /></button></div><div className="activity-visual"><div className="activity-chart-label"><b>{summary?.totalPosts ?? 0}</b><span>publication{summary?.totalPosts === 1 ? "" : "s"} au total</span><div className="chart-legend"><span><i className="legend-violet" />Brouillons & programmations</span><span><i className="legend-mint" />Publiées</span></div></div><div className="area-chart"><div className="chart-gridlines"><i /><i /><i /><i /></div><svg viewBox="0 0 700 180" preserveAspectRatio="none" aria-label="Graphique de publications"><defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#7866ee" stopOpacity=".19" /><stop offset="100%" stopColor="#7866ee" stopOpacity="0" /></linearGradient></defs><path d="M0 142 C70 140 68 104 135 112 S206 131 260 90 S341 119 386 84 S458 98 510 58 S575 77 620 46 S669 54 700 28 L700 180 L0 180 Z" fill="url(#chartFill)" /><path d="M0 142 C70 140 68 104 135 112 S206 131 260 90 S341 119 386 84 S458 98 510 58 S575 77 620 46 S669 54 700 28" fill="none" stroke="#7866ee" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinecap="round" /></svg><div className="chart-x"><span>Sem. 1</span><span>Sem. 2</span><span>Sem. 3</span><span>Cette semaine</span></div></div></div><div className="chart-disclaimer"><Activity size={13} /> Le graphique est indicatif. Les données de performance historiques apparaîtront après la connexion des API.</div></div>
      <div className="panel schedule-panel"><div className="panel-heading"><div><h2>À venir</h2><p>Votre file de publications</p></div><button className="icon-button" onClick={() => onNavigate("calendar")}><ArrowRight size={16} /></button></div><div className="upcoming-list">{postRows.filter(r => r.post.status === "scheduled").slice(0, 4).map(row => <div className="upcoming-row" key={row.post.id}><div className="upcoming-date"><b>{row.post.scheduledAt ? new Date(row.post.scheduledAt).toLocaleDateString("fr-FR", { day: "2-digit" }) : "—"}</b><small>{row.post.scheduledAt ? new Date(row.post.scheduledAt).toLocaleDateString("fr-FR", { month: "short" }) : "—"}</small></div><div className="upcoming-info"><b>{row.post.title}</b><span>{row.platform ? <><PlatformMark platform={row.platform} size="sm" /> {row.handle}</> : "Compte à sélectionner"}</span></div><span className="upcoming-time">{row.post.scheduledAt ? new Date(row.post.scheduledAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "—"}</span></div>)}{postRows.filter(r => r.post.status === "scheduled").length === 0 && <div className="upcoming-empty"><div className="tiny-calendar"><CalendarDays size={21} /></div><b>Le calendrier est à vous.</b><span>Vos contenus programmés s’afficheront ici.</span><button className="text-action" onClick={onNewPost}>Programmer un post <ArrowRight size={14} /></button></div>}</div><button className="panel-footer-link" onClick={() => onNavigate("calendar")}>Ouvrir le calendrier <ArrowRight size={14} /></button></div>
      <div className="panel accounts-panel"><div className="panel-heading"><div><h2>Vos espaces sociaux</h2><p>{accounts.length} profil{accounts.length === 1 ? "" : "s"} dans votre cockpit</p></div><button className="text-action" onClick={() => onNavigate("accounts")}>Tous les comptes <ArrowRight size={14} /></button></div>{accounts.length ? <div className="mini-account-list">{accounts.slice(0, 4).map(account => <div className="mini-account" key={account.id}><PlatformMark platform={account.platform} /><div className="mini-account-name"><b>{account.displayName}</b><small>{account.handle} · {account.niche}</small></div><div className="mini-account-followers"><b>{formatCount(account.followers)}</b><small>abonnés</small></div><StatusPill status={account.connectionStatus} /></div>)}</div> : <div className="accounts-empty"><div className="accounts-empty-copy"><b>Votre réseau, réuni ici.</b><span>Ajoutez vos profils pour préparer un espace de travail par compte.</span><button className="btn-quiet" onClick={onAddAccount}><Plus size={15} /> Ajouter un compte</button></div><div className="platform-stack">{platforms.slice(0, 4).map(p => <PlatformMark key={p} platform={p} />)}</div></div>}<button className="panel-footer-link" onClick={() => onNavigate("accounts")}>Gérer les comptes <ArrowRight size={14} /></button></div>
      <div className="panel progress-panel"><div className="panel-heading"><div><h2>Votre flux de contenu</h2><p>Statut des publications enregistrées</p></div><button className="icon-button" onClick={() => onNavigate("posts")}><MoreHorizontal size={18} /></button></div><div className="content-progress"><div className="progress-ring" style={{ "--progress": pending ? `${Math.round((summary?.publishedPosts ?? 0) / Math.max(pending, 1) * 100)}%` : "8%" } as React.CSSProperties}><div><b>{summary?.totalPosts ?? 0}</b><span>posts</span></div></div><div className="progress-legend"><div><i className="dot draft-dot" /><span>Brouillons</span><b>{Math.max(0, (summary?.totalPosts ?? 0) - pending)}</b></div><div><i className="dot planned-dot" /><span>Programmés</span><b>{summary?.scheduledPosts ?? 0}</b></div><div><i className="dot done-dot" /><span>Publiés</span><b>{summary?.publishedPosts ?? 0}</b></div></div></div><button className="panel-footer-link" onClick={() => onNavigate("posts")}>Voir les publications <ArrowRight size={14} /></button></div>
    </div>
    <div className="bottom-note"><div className="note-badge"><ShieldCheck size={16} /></div><span><b>Votre espace est privé par défaut.</b> Les jetons sociaux sont chiffrés côté serveur; configurez OAuth plateforme par plateforme avant de lancer une publication réelle.</span><button onClick={() => onNavigate("settings")}><ArrowRight size={15} /></button></div>
  </>;
}

function AccountsView({ accounts, workspaceName, loading, search, setSearch, platformFilter, setPlatformFilter, onAdd, onToggle, onAssistant, onDetails, onConnect, connectBusyId, canConnectAccount, onRemove }: { accounts: { id: number; displayName: string; handle: string; platform: string; followers: number; engagementRate: string; niche: string; connectionStatus: string; isActive: boolean; connectedAt: Date }[]; workspaceName: string; loading: boolean; search: string; setSearch: (v: string) => void; platformFilter: string; setPlatformFilter: (v: string) => void; onAdd: () => void; onToggle: (id: number, active: boolean) => void; onAssistant: (id: number) => void; onDetails: (id: number) => void; onConnect: (id: number, platform: string) => void; connectBusyId: number | null; canConnectAccount: (id: number) => boolean; onRemove: (id: number) => void }) {
  return <>
    <SectionHeading eyebrow="VOTRE ÉCOSYSTÈME" title="Comptes sociaux" subtitle="Un espace indépendant pour chaque profil et sa stratégie." action={<button className="btn-primary" onClick={onAdd}><Plus size={16} /> Ajouter un compte</button>} />
    <div className="toolbar">
      <label className="filter-search"><Search size={15} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher un compte…" /></label>
      <label className="filter-select"><Filter size={14} /><select value={platformFilter} onChange={e => setPlatformFilter(e.target.value)}><option>Toutes les plateformes</option>{platforms.map(p => <option key={p}>{p}</option>)}</select><ChevronDown size={14} /></label>
      <span className="toolbar-count">{accounts.length} fiche{accounts.length === 1 ? "" : "s"}</span>
    </div>
    {accounts.some(account => isRetiredSocialPlatform(account.platform)) && <div className="tf-info-banner"><ShieldCheck size={15} /><span>Les fiches de plateformes retirées sont conservées pour l’historique; elles ne sont plus proposées, comptées dans les statistiques, ni connectables.</span></div>}
    {loading ? <div className="panel loading-panel"><Loader2 className="spin" /> Chargement des comptes…</div> : accounts.length ? <div className="account-grid">{accounts.map(account => {
      const retired = isRetiredSocialPlatform(account.platform);
      return <div className={`account-card ${retired ? "account-card-retired" : ""}`} key={account.id}>
        <div className="account-card-main" role="button" tabIndex={0} onClick={() => onDetails(account.id)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") onDetails(account.id); }} aria-label={`Voir les détails historiques de ${account.displayName}`}>
          <div className="account-card-head"><div className="account-ident"><PlatformMark platform={account.platform} size="lg" /><div><b>{account.displayName}</b><span>{account.handle}</span></div></div><button className="icon-button" title="Retirer la fiche" onClick={event => { event.stopPropagation(); onRemove(account.id); }}><MoreHorizontal size={18} /></button></div>
          <div className="account-card-meta">{retired ? <span className="retired-platform-badge">Plateforme retirée · historique conservé</span> : <><span className="niche-tag">{account.niche}</span><StatusPill status={account.connectionStatus} /></>}</div>
          <div className="account-workspace-label">Workspace · {workspaceName}</div>
          {retired ? <div className="retired-account-note">Statistiques et connexion masquées conformément au retrait de cette plateforme.</div> : <div className="account-stats"><div><b>{formatCount(account.followers)}</b><small>Abonnés</small></div><div><b>{Number(account.engagementRate).toFixed(1)}%</b><small>Engagement</small></div><div><b>{account.isActive ? "Actif" : "En pause"}</b><small>État du profil</small></div></div>}
        </div>
        {retired ? <div className="account-card-foot retired-card-foot"><span>Fiche historique en lecture seule</span></div> : <><div className="account-card-foot"><button className="btn-small" onClick={() => onAssistant(account.id)}><Sparkles size={14} /> Assistant IA</button><button className={`switch ${account.isActive ? "on" : ""}`} role="switch" aria-checked={account.isActive} aria-label={`Activer ${account.displayName}`} onClick={() => onToggle(account.id, !account.isActive)}><i /></button></div><div className="account-last-sync"><Clock3 size={12} /> Ajouté le {dateLabel(account.connectedAt, { day: "numeric", month: "short", year: "numeric" })}<button disabled={connectBusyId === account.id || !canConnectAccount(account.id)} onClick={() => onConnect(account.id, account.platform)}>{connectBusyId === account.id ? <Loader2 className="spin" size={12} /> : <Link2 size={12} />}{canConnectAccount(account.id) ? (account.connectionStatus === "connected" ? `Reconnecter ${account.platform}` : `Connecter avec ${account.platform}`) : "Droits de connexion requis"} <ArrowRight size={12} /></button></div></>}
      </div>;
    })}</div> : <div className="panel"><EmptyState icon={Users} title="Commencez par réunir vos profils" text="Ajoutez vos comptes à TrafficFlow pour leur attribuer une niche, un assistant dédié et un calendrier indépendant." action={<button className="btn-primary" onClick={onAdd}><Plus size={15} /> Ajouter mon premier compte</button>} /></div>}
  </>;
}

function ContentView({ media, query, setQuery, uploading, onUpload, onNewPost, onDelete }: { media: { id: number; title: string; mediaType: string; url: string | null; tags: string | null }[]; query: string; setQuery: (v: string) => void; uploading: boolean; onUpload: (event: ChangeEvent<HTMLInputElement>) => void; onNewPost: () => void; onDelete: (id: number) => void }) {
  return <><SectionHeading eyebrow="STUDIO DE CRÉATION" title="Bibliothèque de contenus" subtitle="Retrouvez, organisez et réutilisez vos visuels en un seul endroit." action={<label className={`btn-primary upload-button ${uploading ? "disabled" : ""}`}><Upload size={16} />{uploading ? "Envoi…" : "Importer un média"}<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4" onChange={onUpload} disabled={uploading} hidden /></label>} /><div className="library-stats"><div><span className="library-stat-icon lavender"><Image size={17} /></span><b>{media.length}</b><small>médias visibles</small></div><div><span className="library-stat-icon peach"><Hash size={17} /></span><b>{new Set(media.flatMap(m => (m.tags ?? "").split(",").map(t => t.trim()).filter(Boolean))).size}</b><small>tags utilisés</small></div><div className="library-hint"><Sparkles size={16} /><span>Conseil : nommez vos contenus par campagne ou par format pour les retrouver plus vite.</span></div></div><div className="toolbar"><label className="filter-search"><Search size={15} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher un média ou un tag…" /></label><button className="filter-select" onClick={() => toast.info("Les filtres par type et tag arrivent dans la prochaine version.")}><ListFilter size={15} /> Tous les types <ChevronDown size={14} /></button><span className="toolbar-count">{media.length} éléments</span></div><div className="media-grid">{media.map(item => <article key={item.id} className="media-card"><div className="media-image"><img src={item.url ?? "/"} alt={item.title} loading="lazy" />{item.mediaType === "video" && <span className="video-chip">VIDÉO</span>}{item.id < 0 && <span className="example-chip">EXEMPLE</span>}<button className="media-more" title="Supprimer" onClick={() => onDelete(item.id)}><Trash2 size={14} /></button></div><div className="media-card-body"><b>{item.title}</b><span>{item.mediaType === "video" ? "Vidéo" : "Image"} <i /> {item.id < 0 ? "Visuel de démonstration" : "Dans votre bibliothèque"}</span><div className="tag-row">{(item.tags ?? "").split(",").map(tag => tag.trim()).filter(Boolean).slice(0, 3).map(tag => <i key={tag}>{tag.startsWith("#") ? tag : `#${tag.replace(/\s+/g, "")}`}</i>)}</div></div></article>)}</div>{!media.length && <div className="panel"><EmptyState icon={Image} title="Votre studio est prêt" text="Importez une image ou une vidéo MP4 pour la retrouver facilement au moment de composer vos publications." action={<label className="btn-primary upload-button"><Upload size={15} /> Importer un fichier<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4" onChange={onUpload} hidden /></label>} /></div>}<div className="content-tip"><div><Sparkles size={17} /><b>Les contenus qui performent sont ceux que l’on sait retrouver.</b></div><span>Le stockage média est privé à votre compte. Images et vidéos jusqu’à 10 Mo · JPG, PNG, WebP, MP4.</span><button className="text-action" onClick={onNewPost}>Créer une publication <ArrowRight size={14} /></button></div></>;
}

function CalendarView({ month, setMonth, days, posts, onNew }: { month: Date; setMonth: (v: Date) => void; days: number[]; posts: { post: { id: number; title: string; status: string; scheduledAt: Date | null }; platform: string | null; accountName: string | null }[]; onNew: () => void }) {
  const scheduled = posts.filter(row => row.post.scheduledAt && row.post.status === "scheduled");
  const monthName = month.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const today = new Date();
  const changeMonth = (offset: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + offset, 1));
  return <><SectionHeading eyebrow="PLANIFICATION ÉDITORIALE" title="Calendrier" subtitle="Visualisez votre rythme et gardez une longueur d’avance." action={<button className="btn-primary" onClick={onNew}><Plus size={16} /> Programmer un post</button>} /><div className="calendar-toolbar"><div className="calendar-month-title"><b>{monthName.charAt(0).toUpperCase() + monthName.slice(1)}</b><div className="calendar-arrows"><button onClick={() => changeMonth(-1)} aria-label="Mois précédent"><ChevronLeft size={17} /></button><button onClick={() => setMonth(new Date())}>Aujourd’hui</button><button onClick={() => changeMonth(1)} aria-label="Mois suivant"><ChevronRight size={17} /></button></div></div><div className="calendar-key"><span><i className="legend-violet" />Programmé</span><span><i className="legend-mint" />Publié</span><span><i className="legend-gray" />Brouillon</span></div></div><div className="calendar-wrap"><div className="calendar-grid calendar-weekdays">{["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."].map(day => <div key={day}>{day}</div>)}</div><div className="calendar-grid calendar-days">{days.map((day, index) => {
    const valid = day > 0 && day <= new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const dayDate = valid ? new Date(month.getFullYear(), month.getMonth(), day) : null;
    const todays = dayDate && dayDate.toDateString() === today.toDateString();
    const postsToday = valid ? posts.filter(row => row.post.scheduledAt && new Date(row.post.scheduledAt).toDateString() === dayDate?.toDateString()) : [];
    return <div className={`calendar-cell ${valid ? "" : "outside"} ${todays ? "is-today" : ""}`} key={index}><span className="calendar-day-num">{valid ? <i className={todays ? "today-dot" : ""}>{day}</i> : ""}</span>{postsToday.slice(0, 2).map(row => <div className={`calendar-event ${row.post.status}`} key={row.post.id}><span>{row.post.scheduledAt && new Date(row.post.scheduledAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span><b>{row.post.title}</b></div>)}{postsToday.length > 2 && <span className="more-events">+{postsToday.length - 2} autres</span>}{valid && <button className="calendar-add" title="Créer une publication" onClick={onNew}><Plus size={14} /></button>}</div>;
  })}</div></div><div className="calendar-bottom"><div><CalendarDays size={15} /><b>{scheduled.length}</b> publication{scheduled.length === 1 ? "" : "s"} programmée{scheduled.length === 1 ? "" : "s"}</div><span>Les horaires suivent votre fuseau local.</span></div></>;
}

function PostsView({ rows, filter, setFilter, accounts, loading, onNew, onDelete }: { rows: { post: { id: number; title: string; status: string; scheduledAt: Date | null; createdAt: Date; caption: string | null }; accountName: string | null; platform: string | null; handle: string | null }[]; filter: string; setFilter: (v: string) => void; accounts: Map<number, { displayName: string }>; loading: boolean; onNew: () => void; onDelete: (id: number) => void }) {
  return <><SectionHeading eyebrow="VOTRE FILE ÉDITORIALE" title="Publications" subtitle="Brouillons, programmation et historique dans une seule liste." action={<button className="btn-primary" onClick={onNew}><Plus size={16} /> Composer</button>} /><div className="post-summary-strip"><div><span>À préparer</span><b>{rows.filter(r => r.post.status === "draft").length}</b><i className="dot draft-dot" /></div><div><span>Programmées</span><b>{rows.filter(r => r.post.status === "scheduled").length}</b><i className="dot planned-dot" /></div><div><span>Publiées</span><b>{rows.filter(r => r.post.status === "published").length}</b><i className="dot done-dot" /></div><div><span>Échecs</span><b>{rows.filter(r => r.post.status === "failed").length}</b><i className="dot failed-dot" /></div></div><div className="toolbar"><div className="segmented-filter">{[{ key: "Toutes", label: "Toutes" }, { key: "draft", label: "Brouillons" }, { key: "scheduled", label: "Programmées" }, { key: "published", label: "Publiées" }, { key: "failed", label: "Échecs" }].map(item => <button key={item.key} className={filter === item.key ? "active" : ""} onClick={() => setFilter(item.key)}>{item.label}</button>)}</div><span className="toolbar-count">{rows.length} publications</span></div><div className="panel table-panel"><div className="posts-table-head"><span>CONTENU</span><span>COMPTE</span><span>STATUT</span><span>DATE</span><span /></div>{loading ? <div className="table-empty"><Loader2 className="spin" /> Chargement des publications…</div> : rows.length ? rows.map(row => <div className="posts-table-row" key={row.post.id}><div className="post-title-cell"><div className="post-doc-icon"><FileText size={16} /></div><div><b>{row.post.title}</b><small>{row.post.caption?.slice(0, 76) || "Pas encore de légende"}{row.post.caption && row.post.caption.length > 76 ? "…" : ""}</small></div></div><div className="post-account-cell">{row.platform ? <><PlatformMark platform={row.platform} size="sm" /><div><b>{row.accountName}</b><small>{row.handle}</small></div></> : <span className="muted-copy">Aucun compte lié</span>}</div><div><StatusPill status={row.post.status} /></div><div className="post-date-cell">{row.post.scheduledAt ? dateLabel(row.post.scheduledAt) : dateLabel(row.post.createdAt, { day: "numeric", month: "short", year: "numeric" })}</div><button className="icon-button" title="Supprimer" onClick={() => onDelete(row.post.id)}><Trash2 size={15} /></button></div>) : <EmptyState icon={FileText} title="Aucune publication pour l’instant" text="Créez un brouillon avec votre contenu ou programmez une publication pour la retrouver ici." action={<button className="btn-primary" onClick={onNew}><Plus size={15} /> Créer ma première publication</button>} />}</div><div className="publishing-note"><ShieldCheck size={15} /><span>TrafficFlow enregistre vos brouillons et horaires. L’envoi effectif vers un réseau sera activé après configuration de l’API officielle correspondante.</span></div></>;
}

function InteractionsView({ accounts, onAccounts }: { accounts: { id: number; platform: string; displayName: string; connectionStatus: string }[]; onAccounts: () => void }) {
  const connected = accounts.filter(account => account.connectionStatus === "connected").length;
  const connectionLabel = (status: string) => ({ connected: "connecté", pending: "à connecter", disconnected: "reconnexion requise", error: "erreur de connexion" }[status] ?? "statut inconnu");
  const connectionSummary = connected > 0 ? `${connected} compte${connected === 1 ? "" : "s"} connecté${connected === 1 ? "" : "s"} · les APIs d’interactions sont utilisées selon leurs permissions` : "Connectez un compte pour activer les interactions";
  return <><SectionHeading eyebrow="BOÎTE DE RÉCEPTION" title="Interactions" subtitle="Commentaires, mentions et messages regroupés par compte — lorsque les APIs les exposent." action={<button className="btn-secondary" onClick={onAccounts}><Link2 size={15} /> Gérer les connexions</button>} /><div className="interaction-kpis"><div><span>Messages non lus</span><b>—</b><small>{connectionSummary}</small></div><div><span>Commentaires</span><b>—</b><small>{connectionSummary}</small></div><div><span>Mentions</span><b>—</b><small>{connectionSummary}</small></div></div><div className="panel interaction-connect-panel"><div className="interaction-illustration"><div className="bubble bubble-left"><MessageCircle size={17} /></div><div className="bubble bubble-right"><Send size={17} /></div><div className="bubble bubble-center"><Bell size={20} /></div></div><div className="eyebrow">INBOX MULTI-COMPTES</div><h2>Une conversation à la fois.</h2><p>La boîte de réception s’activera au rythme des autorisations de chaque plateforme. Les messages restent toujours liés au compte concerné et à ses permissions d’assistant.</p>{accounts.length ? <div className="connection-chips">{accounts.slice(0, 4).map(a => <span key={a.id}><PlatformMark platform={a.platform} size="sm" />{a.displayName}<i>{connectionLabel(a.connectionStatus)}</i></span>)}</div> : <button className="btn-primary" onClick={onAccounts}><Plus size={15} /> Ajouter un compte social</button>}<div className="permission-note"><ShieldCheck size={15} /> Aucune réponse automatique n’est envoyée sans permission configurée.</div></div></>;
}

function AssistantView({ accounts, assistants, selected, setSelected, brief, setBrief, task, setTask, providerStatus, result, setResult, loading, settingsOpen, setSettingsOpen, settings, setSettings, activeAssistant, onGenerate, onSaveSettings, onUseResult }: { accounts: { id: number; displayName: string; platform: string; niche: string; handle: string }[]; assistants: { socialAccountId: number; tone: string; language: string; style: string; audience: string; rules: string | null; permission: string }[]; selected: string; setSelected: (v: string) => void; brief: string; setBrief: (v: string) => void; task: AiGenerationTask; setTask: (v: AiGenerationTask) => void; providerStatus?: { primary: { configured: boolean }; fallback: { configured: boolean }; ready: boolean }; result: string; setResult: (v: string) => void; loading: boolean; settingsOpen: boolean; setSettingsOpen: (v: boolean) => void; settings: { tone: string; language: string; style: string; audience: string; rules: string; permission: "suggestions" | "preparation" | "automation" | "replies" }; setSettings: (v: { tone: string; language: string; style: string; audience: string; rules: string; permission: "suggestions" | "preparation" | "automation" | "replies" }) => void; activeAssistant?: { socialAccountId: number; tone: string; language: string; style: string; audience: string; rules: string | null; permission: string }; onGenerate: () => void; onSaveSettings: () => void; onUseResult: () => void }) {
  const activeAccount = accounts.find(a => a.id === Number(selected)) ?? accounts[0];
  const current = assistants.find(a => a.socialAccountId === activeAccount?.id) ?? activeAssistant;
  const permissionLabels: Record<string, string> = { suggestions: "Suggestions uniquement", preparation: "Préparation automatique", automation: "Automatisation autorisée", replies: "Réponses automatiques (si API autorisée)" };
  const openSettings = () => { if (current) setSettings({ tone: current.tone, language: current.language, style: current.style, audience: current.audience, rules: current.rules ?? "", permission: (current.permission as typeof settings.permission) || "suggestions" }); setSettingsOpen(true); };
  return <><SectionHeading eyebrow="VOTRE ÉQUIPE CRÉATIVE" title="Assistants IA" subtitle="Un assistant dédié, avec son propre ton et son propre contexte pour chaque compte." action={activeAccount ? <button className="btn-secondary" onClick={openSettings}><Settings2 size={15} /> Configurer l’assistant</button> : undefined} />{accounts.length ? <><div className="assistant-layout"><div className="assistant-side panel"><div className="assistant-side-title"><Sparkles size={16} /> VOS ASSISTANTS <span>{accounts.length}</span></div>{accounts.map(account => <button key={account.id} onClick={() => { setSelected(String(account.id)); setResult(""); }} className={`assistant-account ${activeAccount?.id === account.id ? "selected" : ""}`}><PlatformMark platform={account.platform} /><span><b>{account.displayName}</b><small>{account.handle}</small></span><i className="assistant-online" /></button>)}<div className="assistant-privacy"><ShieldCheck size={15} /><span>Chaque assistant ne travaille qu’avec le contexte de son compte.</span></div></div><div className="assistant-workspace"><div className="assistant-profile panel"><div className="assistant-profile-left"><div className="assistant-spark-icon"><WandSparkles size={20} /></div><div><div className="eyebrow">ASSISTANT PERSONNEL</div><h2>{activeAccount.displayName} <span>· {activeAccount.platform}</span></h2><p>{activeAccount.niche} <i /> {current?.tone ?? "Authentique"} <i /> {current?.language ?? "Français"}</p></div></div><div className="permission-pill"><ShieldCheck size={13} />{permissionLabels[current?.permission ?? "suggestions"] ?? "Suggestions uniquement"}</div></div><div className="assistant-prompt panel"><div className="assistant-provider-note" role="status">{providerStatus ? providerStatus.ready ? `Gemini ${providerStatus.primary.configured ? "configuré" : "à configurer"} · repli Groq ${providerStatus.fallback.configured ? "configuré" : "à configurer"}` : "Assistant indisponible : configurez GEMINI_API_KEY ou GROQ_API_KEY côté serveur." : "Vérification de la configuration des fournisseurs…"}</div><label className="assistant-task-select">Type de demande<select value={task} onChange={event => setTask(event.target.value as AiGenerationTask)}>{Object.entries(AI_GENERATION_TASK_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><div className="panel-heading"><div><h3>Qu’allez-vous partager ?</h3><p>Donnez une intention, un sujet ou quelques notes à votre assistant.</p></div><span className="ai-powered"><Sparkles size={13} /> IA</span></div><textarea value={brief} onChange={e => setBrief(e.target.value)} maxLength={2000} placeholder="Ex. Une vidéo en coulisses de notre nouvelle collection. Je veux raconter le choix des matières de façon simple et donner envie de découvrir les pièces…" /><div className="prompt-bottom"><span>{brief.length}/2 000 · Le ton de votre compte est pris en compte</span><button className="btn-primary" onClick={onGenerate} disabled={loading}>{loading ? <Loader2 className="spin" size={15} /> : <WandSparkles size={15} />}{loading ? "Création…" : "Générer une proposition"} <ArrowRight size={14} /></button></div></div>{result ? <div className="ai-result panel"><div className="ai-result-head"><div><span className="result-spark"><Sparkles size={15} /></span><b>Une proposition pour {activeAccount.displayName}</b></div><button className="icon-button" onClick={() => setResult("")}><X size={16} /></button></div><textarea value={result} onChange={e => setResult(e.target.value)} rows={7} /><div className="ai-result-bottom"><span>Relisez et adaptez avant toute utilisation.</span><button className="btn-primary" onClick={onUseResult}><FileText size={15} /> Préparer comme brouillon</button></div></div> : <div className="assistant-tips"><div><span className="tip-number">01</span><b>Décrivez le contexte</b><small>Un lancement, une astuce, une coulisse…</small></div><div><span className="tip-number">02</span><b>Précisez votre intention</b><small>Informer, inspirer, engager…</small></div><div><span className="tip-number">03</span><b>Relisez la proposition</b><small>Vous gardez le dernier mot, toujours.</small></div></div>}</div></div>{settingsOpen && <Modal title={`Assistant de ${activeAccount.displayName}`} eyebrow="CONTEXTE & PERMISSIONS" onClose={() => setSettingsOpen(false)}><div className="modal-form"><p className="form-intro">Ces réglages s’appliquent uniquement à cet assistant et à ce compte social.</p><label>Ton de voix<input value={settings.tone} onChange={e => setSettings({ ...settings, tone: e.target.value })} maxLength={80} /></label><label>Langue<input value={settings.language} onChange={e => setSettings({ ...settings, language: e.target.value })} maxLength={48} /></label><label>Style de communication<input value={settings.style} onChange={e => setSettings({ ...settings, style: e.target.value })} maxLength={160} /></label><label>Audience<textarea rows={2} value={settings.audience} onChange={e => setSettings({ ...settings, audience: e.target.value })} maxLength={255} /></label><label>Règles supplémentaires<textarea rows={3} value={settings.rules} onChange={e => setSettings({ ...settings, rules: e.target.value })} maxLength={4000} placeholder="Éviter les promesses exagérées, tutoyer, citer les sources…" /></label><label>Permission de l’assistant<select value={settings.permission} onChange={e => setSettings({ ...settings, permission: e.target.value as typeof settings.permission })}><option value="suggestions">Suggestions uniquement</option><option value="preparation">Préparation automatique</option><option value="automation">Automatisation autorisée</option><option value="replies">Réponses automatiques (si l’API le permet)</option></select></label><div className="secure-note"><ShieldCheck size={16} /><span>Le niveau de permission est enregistré. Cette V1 génère des suggestions et ne publie ni ne répond automatiquement.</span></div><div className="modal-actions"><button className="btn-quiet" onClick={() => setSettingsOpen(false)}>Annuler</button><button className="btn-primary" onClick={onSaveSettings}>Enregistrer le contexte <Check size={15} /></button></div></div></Modal>}</> : <div><div className="panel"><EmptyState icon={Sparkles} title="Chaque compte mérite sa voix" text="Ajoutez un compte social pour créer son assistant dédié, définir son ton et générer des idées de contenu avec son propre contexte." action={<button className="btn-secondary" onClick={() => toast.info("Ajoutez un compte depuis le menu Comptes sociaux.")}><Users size={15} /> Découvrir les comptes</button>} /></div></div>}</>;
}

function AnalyticsView({ analytics, accounts, snapshots }: { analytics?: { followers: number; scheduled: number; published: number; engagementRate: number; byPlatform: { platform: string; accounts: number; followers: number }[] }; accounts: { id: number; platform: string; displayName: string; handle: string; followers: number; engagementRate: string; isActive: boolean }[]; snapshots: { id: number; social_account_id: number; platform: string; metric_date: string; metrics: Record<string, number>; source: string }[] }) {
  const latestAccountSnapshots = new Map<number, typeof snapshots[number]>();
  for (const row of snapshots) {
    const previous = latestAccountSnapshots.get(row.social_account_id);
    if (!previous || row.metric_date > previous.metric_date) {
      latestAccountSnapshots.set(row.social_account_id, row);
    } else if (previous.metric_date === row.metric_date) {
      latestAccountSnapshots.set(row.social_account_id, {
        ...previous,
        metrics: { ...previous.metrics, ...row.metrics },
        source: `${previous.source},${row.source}`,
      });
    }
  }
  const latestXProfiles = new Map<number, typeof snapshots[number]>();
  for (const row of snapshots) {
    if (row.platform !== "X" || !row.source.includes("x_profile_public_metrics")) continue;
    const previous = latestXProfiles.get(row.social_account_id);
    if (!previous || row.metric_date > previous.metric_date) latestXProfiles.set(row.social_account_id, row);
  }
  const followerMetricByPlatform: Record<string, string[]> = {
    YouTube: ["subscribers", "subscribersgained"], Instagram: ["followers", "follower_count"],
    Facebook: ["page_follows", "followers"], Threads: ["followers", "follower_count"],
    TikTok: ["follower_count", "followers_count"], LinkedIn: ["followers", "follower_count"], X: ["followers_count"],
  };
  const followerCount = (account: typeof accounts[number]) => {
    const metrics = latestAccountSnapshots.get(account.id)?.metrics ?? {};
    const metric = (followerMetricByPlatform[account.platform] ?? []).find(key => typeof metrics[key] === "number");
    return metric ? Number(metrics[metric]) : Number(account.followers ?? 0);
  };
  const platformRows = Array.from(new Set(accounts.map(row => row.platform))).map(platform => {
    const rows = accounts.filter(account => account.platform === platform);
    return { platform, accounts: rows.length, followers: rows.reduce((sum, account) => sum + followerCount(account), 0) };
  });
  const highest = Math.max(...platformRows.map(row => row.followers), 1);
  const totals = snapshots.filter(row => row.source !== "x_profile_public_metrics").reduce((acc, row) => { for (const [name, value] of Object.entries(row.metrics ?? {})) acc[name] = (acc[name] ?? 0) + Number(value || 0); return acc; }, {} as Record<string, number>);
  const metricLabels: Record<string, string> = { views: "Vues", likes: "Likes", comments: "Commentaires", impressions: "Impressions", reach: "Portée", estimatedminuteswatched: "Minutes regardées", post_impressions: "Impressions X", post_engagements: "Engagements X", post_likes: "J’aime X", post_replies: "Réponses X", post_retweets: "Republications X", post_quotes: "Citations X", post_bookmarks: "Signets X", post_profile_visits: "Visites du profil X", post_url_clicks: "Clics sur liens X", post_media_views: "Vues médias X" };
  const xProfileMetrics: Record<string, string> = { followers_count: "Abonnés", following_count: "Abonnements", tweet_count: "Publications", listed_count: "Listes" };
  const xProfileRows = accounts.flatMap(account => {
    const snapshot = latestXProfiles.get(account.id);
    return account.platform === "X" && snapshot ? [{ account, snapshot }] : [];
  });
  const profileMetricCards = xProfileRows.flatMap(({ account, snapshot }) => Object.entries(xProfileMetrics).flatMap(([key, label]) => {
    const value = snapshot.metrics[key];
    return typeof value === "number" ? [<MetricCard key={`${account.id}-${key}`} title={`${account.displayName} · ${label}`} value={formatCount(value)} detail={`X · ${snapshot.metric_date}`} icon={Activity} color="blue" />] : [];
  }));
  return <><SectionHeading eyebrow="VOTRE CROISSANCE, SANS MÉLANGER LES COMPTES" title="Analytics" subtitle="Une vue unifiée — chaque chiffre reste attribué à son compte d’origine." action={<button className="btn-secondary" onClick={() => toast.info("La collecte X est quotidienne. Les nouveaux chiffres apparaissent après le prochain passage du planificateur.")}><CalendarDays size={15} /> Depuis le début</button>} /><div className="analytics-disclaimer"><Activity size={15} /><span>{snapshots.length ? `${snapshots.length} snapshot(s) fournisseur(s) enregistré(s). Les statistiques de profil X sont affichées à leur dernière date de collecte; les autres abonnés restent des valeurs enregistrées dans le Workspace.` : "Aucun snapshot fournisseur n’est encore disponible. Les chiffres affichés sont les valeurs enregistrées dans le Workspace jusqu’à la première collecte."}</span></div><div className="metrics-grid analytics-metrics"><MetricCard title="Abonnés cumulés" value={formatCount(platformRows.reduce((sum, row) => sum + row.followers, 0))} detail={xProfileRows.length ? "X synchronisé · autres profils selon leur valeur enregistrée" : "valeurs enregistrées dans le Workspace"} icon={Users} color="violet" /><MetricCard title="Taux d’engagement moyen" value={`${(analytics?.engagementRate ?? 0).toFixed(1)}%`} detail="valeur enregistrée dans le Workspace" icon={ArrowUpRight} color="mint" /><MetricCard title="Publications programmées" value={String(analytics?.scheduled ?? 0)} detail="dans le calendrier" icon={CalendarDays} color="amber" /><MetricCard title="Publications publiées" value={String(analytics?.published ?? 0)} detail="enregistrées dans TrafficFlow" icon={CheckCircle2} color="blue" /></div>{latestAccountSnapshots.size > 0 && <div className="panel analytics-real-panel"><div className="panel-heading"><div><h2>Dernières mesures par compte connecté</h2><p>Valeurs réellement retournées par les fournisseurs, sans chiffre inventé</p></div><Activity size={17} /></div><div className="metrics-grid analytics-metrics">{accounts.flatMap(account => { const row = latestAccountSnapshots.get(account.id); if (!row) return []; const entries = Object.entries(row.metrics).filter(([, value]) => typeof value === "number").slice(0, 4); return entries.map(([key, value]) => <MetricCard key={`${account.id}-${key}`} title={`${account.displayName} · ${key.replaceAll("_", " ")}`} value={formatCount(value)} detail={`${account.platform} · ${row.metric_date}`} icon={Activity} color="blue" />); })}</div></div>}{profileMetricCards.length > 0 && <div className="panel analytics-real-panel"><div className="panel-heading"><div><h2>Statistiques publiques des profils X</h2><p>Dernière collecte par compte, sans additionner les snapshots quotidiens</p></div><BarChart3 size={17} /></div><div className="metrics-grid analytics-metrics">{profileMetricCards}</div></div>}{snapshots.length > 0 && <div className="panel analytics-real-panel"><div className="panel-heading"><div><h2>Mesures fournisseurs collectées</h2><p>Sommes des snapshots de performance disponibles</p></div><BarChart3 size={17} /></div><div className="metrics-grid analytics-metrics">{Object.entries(totals).filter(([name]) => metricLabels[name]).slice(0, 6).map(([name, value]) => <MetricCard key={name} title={metricLabels[name]} value={formatCount(value)} detail={`${snapshots.length} snapshot(s)`} icon={Activity} color="blue" />)}</div></div>}<div className="analytics-grid"><div className="panel analytics-platform-panel"><div className="panel-heading"><div><h2>Répartition par plateforme</h2><p>Audiences additionnées, non dédupliquées</p></div><BarChart3 size={17} /></div>{platformRows.length ? platformRows.map(platform => <div className="platform-analytics-row" key={platform.platform}><div className="platform-analytics-label"><PlatformMark platform={platform.platform} size="sm" /><b>{platform.platform}</b><span>{platform.accounts} profil{platform.accounts === 1 ? "" : "s"}</span><strong>{formatCount(platform.followers)}</strong></div><div className="platform-track"><i style={{ width: `${Math.max(3, platform.followers / highest * 100)}%` }} /></div></div>) : <div className="empty-inline"><Users size={18} />Vos données apparaîtront après l’ajout de profils.</div>}</div><div className="panel account-analytics-panel"><div className="panel-heading"><div><h2>Performance par compte</h2><p>Les profils gardent leurs propres statistiques</p></div></div>{accounts.length ? accounts.map(account => <div className="analytics-account-row" key={account.id}><PlatformMark platform={account.platform} /><div><b>{account.displayName}</b><small>{account.handle}</small></div><div className="account-analytics-value"><b>{formatCount(followerCount(account))}</b><small>{latestAccountSnapshots.has(account.id) ? `mesure ${latestAccountSnapshots.get(account.id)?.metric_date}` : "abonnés enregistrés"}</small></div><div className="account-analytics-rate"><b>{Number(account.engagementRate).toFixed(1)}%</b><small>engagement de référence</small></div></div>) : <div className="empty-inline">Ajoutez un compte pour comparer les profils.</div>}</div></div><div className="analytics-future panel"><div className="future-icon"><BarChart3 size={17} /></div><div><b>La donnée juste, au bon endroit.</b><span>{snapshots.length ? "Les mesures ci-dessus proviennent des snapshots fournisseurs enregistrés et restent attribuées à leur compte." : "La collecte quotidienne affichera les statistiques X dès qu’elle aura été exécutée et les connecteurs seront autorisés."}</span></div><span className="future-badge">{snapshots.length ? "DONNÉES RÉELLES" : "EN ATTENTE DU PREMIER SNAPSHOT"}</span></div></>;
}
function MetricCard({ title, value, detail, icon: Icon, color }: { title: string; value: string; detail: string; icon: LucideIcon; color: string }) { return <div className="metric-card"><div className="metric-top"><span>{title}</span><span className={`metric-icon ${color}`}><Icon size={17} /></span></div><div className="metric-value">{value}</div><div className="metric-detail">{detail}</div></div>; }

function AutomationView({ accounts, onAssistants }: { accounts: { id: number; displayName: string; platform: string; isActive: boolean }[]; onAssistants: () => void }) {
  const rows = [{ title: "Publier les contenus programmés", detail: "Envoi aux réseaux à la date prévue", icon: Send, state: "Disponible après OAuth" }, { title: "Générer des variations de captions", detail: "Adapter une idée à chaque plateforme", icon: WandSparkles, state: "Préparation manuelle" }, { title: "Réutiliser un contenu", detail: "Créer une nouvelle version à partir d’un post", icon: Activity, state: "Bientôt disponible" }, { title: "Répondre aux interactions", detail: "Selon permissions et capacités officielles", icon: MessageCircle, state: "Verrouillé par permissions" }];
  return <><SectionHeading eyebrow="RÈGLES & TÂCHES" title="Automatisations" subtitle="Préparez le terrain pour automatiser — en respectant les permissions de chaque réseau." action={<button className="btn-secondary" onClick={onAssistants}><ShieldCheck size={15} /> Permissions IA</button>} /><div className="automation-banner"><div className="automation-banner-icon"><Zap size={19} /></div><div><b>Des automatismes transparents, jamais hors contrôle.</b><span>Les tâches planifiées ne seront exécutées qu’après configuration d’un connecteur officiel et avec les droits accordés par l’utilisateur.</span></div><span className="safe-tag"><ShieldCheck size={13} /> SÉCURISÉ</span></div><div className="automation-list">{rows.map((row, index) => <div className="automation-row panel" key={row.title}><div className={`automation-row-icon icon-${index}`}><row.icon size={18} /></div><div className="automation-copy"><b>{row.title}</b><span>{row.detail}</span></div><span className="automation-state"><i />{row.state}</span><button className="btn-small" onClick={() => toast.info("Cette automatisation sera activée après intégration de l’API officielle.")}>Détails <ArrowRight size={13} /></button></div>)}</div><div className="panel automation-account-panel"><div className="panel-heading"><div><h2>Périmètre des comptes</h2><p>Chaque tâche sera rattachée à un seul compte social.</p></div><span className="automation-count">{accounts.length} compte{accounts.length === 1 ? "" : "s"}</span></div>{accounts.length ? <div className="automation-account-list">{accounts.map(account => <div key={account.id}><PlatformMark platform={account.platform} size="sm" /><b>{account.displayName}</b><span>{account.isActive ? "Actif" : "En pause"}</span><i className={account.isActive ? "live-dot" : "paused-dot"} /></div>)}</div> : <div className="empty-inline">Aucun compte configuré. Ajoutez un profil pour définir son périmètre.</div>}</div></>;
}
function NotificationsView() { return <><SectionHeading eyebrow="CENTRE DE NOTIFICATIONS" title="Notifications" subtitle="Un seul endroit pour les mises à jour de vos comptes et de vos tâches." /><div className="panel notification-panel"><EmptyState icon={Bell} title="Rien à signaler pour le moment" text="Les alertes de synchronisation, les échecs de tâches et les confirmations de publication s’afficheront ici dès que les intégrations officielles seront configurées." action={<div className="notification-toggle-row"><span><b>Notifications produit</b><small>Les alertes visibles dans TrafficFlow</small></span><span className="static-toggle"><i /></span></div>} /></div></>; }
function SettingsView({ user, onLogout }: { user?: { name?: string | null; email?: string | null } | null; onLogout: () => void }) { return <><SectionHeading eyebrow="VOTRE ESPACE" title="Paramètres" subtitle="Identité, sécurité et préférences de votre espace TrafficFlow." /><div className="settings-grid"><div className="panel settings-card"><div className="settings-icon"><Users size={18} /></div><div className="eyebrow">PROFIL</div><h2>Votre compte TrafficFlow</h2><p>Votre compte connecté et votre espace de travail personnel.</p><div className="settings-field"><span>Nom</span><b>{user?.name || "Utilisateur"}</b></div><div className="settings-field"><span>Adresse e-mail</span><b>{user?.email || "Non renseignée"}</b></div><div className="settings-field"><span>Authentification</span><b><ShieldCheck size={14} /> Session sécurisée</b></div></div><div className="panel settings-card"><div className="settings-icon amber"><Link2 size={18} /></div><div className="eyebrow">INTÉGRATIONS</div><h2>Plateformes sociales</h2><p>Pour connecter un profil : créez sa fiche dans « Comptes sociaux », puis cliquez « Connecter avec … ». Chaque application développeur doit autoriser le callback exact indiqué ci-dessous.</p>{settingsPlatforms.map(p => <div className="integration-row" key={p}><PlatformMark platform={p} size="sm" /><b>{p}</b><span className="coming-label">OAuth serveur · à valider</span></div>)}<div className="secure-note"><ShieldCheck size={15} /><span>Variables serveur : Instagram/Facebook/Threads → identifiants dédiés ou META_APP_ID/META_APP_SECRET; TikTok → TIKTOK_CLIENT_KEY/TIKTOK_CLIENT_SECRET; YouTube → YOUTUBE_CLIENT_ID/YOUTUBE_CLIENT_SECRET (ou Google); LinkedIn → LINKEDIN_CLIENT_ID/LINKEDIN_CLIENT_SECRET; X → X_CLIENT_ID/X_CLIENT_SECRET. Configurez aussi APP_URL, SOCIAL_OAUTH_STATE_SECRET (32+ caractères) et SOCIAL_TOKEN_ENCRYPTION_KEY. Valeurs serveur uniquement, jamais dans le navigateur.</span></div><div className="secure-note"><Link2 size={15} /><span>URI de retour : <code>{typeof window !== "undefined" ? window.location.origin : "https://votre-domaine"}/api/social/oauth/&lt;Plateforme&gt;/callback</code> — ajoutez l’URI correspondante, au caractère près, dans la console développeur du réseau.</span></div></div><div className="panel settings-card security-card"><div className="settings-icon mint"><ShieldCheck size={18} /></div><div className="eyebrow">CONFIDENTIALITÉ</div><h2>Vos données, vos règles.</h2><p>Les enregistrements de contenu et comptes sont rattachés à votre utilisateur. Les tokens sociaux sont chiffrés côté serveur après autorisation.</p><div className="security-list"><span><CheckCircle2 size={15} /> Accès aux enregistrements filtré par utilisateur</span><span><CheckCircle2 size={15} /> Aucun secret côté navigateur</span><span><CheckCircle2 size={15} /> Suggestions IA et automatisations exécutées selon vos règles</span></div><button className="btn-secondary" onClick={onLogout}><LogOut size={15} /> Se déconnecter</button></div></div></>; }

function Modal({ title, eyebrow, onClose, children, wide = false }: { title: string; eyebrow?: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><div className={`modal-card ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}><div className="modal-top"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h2>{title}</h2></div><button className="icon-button" onClick={onClose} aria-label="Fermer"><X size={18} /></button></div>{children}</div></div>;
}
