import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto";
import type { Application, Request, Response } from "express";
import { parse as parseCookie } from "cookie";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../shared/database.types";
import type { SocialPlatform } from "../../shared/social-platforms";
import { getSupabaseAdmin } from "../_core/supabaseAdmin";

const API_VERSION = process.env.SOCIAL_API_VERSION ?? "v27.0";
const STATE_TTL_MS = 10 * 60 * 1000;
const CODE_COOKIE_TTL_SECONDS = 5 * 60;
export type SocialProvider = SocialPlatform;
export const SOCIAL_OAUTH_PROVIDERS = {
  Instagram: { code: "instagram", displayName: "Instagram", callbackPath: "/api/social/oauth/Instagram/callback" },
  Facebook: { code: "facebook", displayName: "Facebook", callbackPath: "/api/social/oauth/Facebook/callback" },
  TikTok: { code: "tiktok", displayName: "TikTok", callbackPath: "/api/social/oauth/TikTok/callback" },
  YouTube: { code: "youtube", displayName: "YouTube", callbackPath: "/api/social/oauth/YouTube/callback" },
  Threads: { code: "threads", displayName: "Threads", callbackPath: "/api/social/oauth/Threads/callback" },
  X: { code: "x", displayName: "X/Twitter", callbackPath: "/api/social/oauth/X/callback" },
  LinkedIn: { code: "linkedin", displayName: "LinkedIn", callbackPath: "/api/social/oauth/LinkedIn/callback" },
} as const;
const PROVIDERS = Object.keys(SOCIAL_OAUTH_PROVIDERS) as SocialProvider[];
type Config = {
  platform: SocialProvider;
  clientId: string;
  clientSecret: string;
  authorizationUrl: string;
  tokenUrl: string;
  scopes: string[];
};
type OAuthState = {
  version: 1;
  platform: SocialProvider;
  userId: string;
  workspaceId: string;
  accountId: number;
  redirectUri: string;
  nonce: string;
  issuedAt: number;
  expiresAt: number;
};
type AuthenticatedRequest = { client: SupabaseClient<Database>; userId: string };
type OAuthTransaction = { nonce?: string; stateHash?: string; verifier?: string };
type OAuthHandoff = { code?: string; state?: string; verifier?: string };
const env = (name: string) => process.env[name]?.trim() ?? "";

function config(platform: SocialProvider): Config | null {
  const credentials: Record<SocialProvider, [string, string]> = {
    Instagram: [env("INSTAGRAM_CLIENT_ID") || env("META_APP_ID"), env("INSTAGRAM_CLIENT_SECRET") || env("META_APP_SECRET")],
    Facebook: [env("FACEBOOK_CLIENT_ID") || env("META_APP_ID"), env("FACEBOOK_CLIENT_SECRET") || env("META_APP_SECRET")],
    Threads: [env("THREADS_CLIENT_ID") || env("META_APP_ID"), env("THREADS_CLIENT_SECRET") || env("META_APP_SECRET")],
    TikTok: [env("TIKTOK_CLIENT_KEY"), env("TIKTOK_CLIENT_SECRET")],
    YouTube: [env("YOUTUBE_CLIENT_ID") || env("GOOGLE_CLIENT_ID"), env("YOUTUBE_CLIENT_SECRET") || env("GOOGLE_CLIENT_SECRET")],
    LinkedIn: [env("LINKEDIN_CLIENT_ID"), env("LINKEDIN_CLIENT_SECRET")],
    X: [env("X_CLIENT_ID"), env("X_CLIENT_SECRET")],
  };
  const [clientId, clientSecret] = credentials[platform];
  if (!clientId || !clientSecret) return null;
  const definitions: Record<SocialProvider, Omit<Config, "platform" | "clientId" | "clientSecret">> = {
    Instagram: { authorizationUrl: "https://www.instagram.com/oauth/authorize", tokenUrl: "https://api.instagram.com/oauth/access_token", scopes: ["instagram_business_basic", "instagram_business_content_publish", "instagram_business_manage_insights"] },
    Facebook: { authorizationUrl: `https://www.facebook.com/${API_VERSION}/dialog/oauth`, tokenUrl: `https://graph.facebook.com/${API_VERSION}/oauth/access_token`, scopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "read_insights"] },
    Threads: { authorizationUrl: "https://threads.com/oauth/authorize", tokenUrl: "https://graph.threads.com/oauth/access_token", scopes: ["threads_basic", "threads_content_publish", "threads_manage_insights"] },
    TikTok: { authorizationUrl: "https://www.tiktok.com/v2/auth/authorize/", tokenUrl: "https://open.tiktokapis.com/v2/oauth/token/", scopes: ["user.info.basic", "user.info.profile", "user.info.stats", "video.list", "video.publish"] },
    YouTube: { authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth", tokenUrl: "https://oauth2.googleapis.com/token", scopes: ["openid", "https://www.googleapis.com/auth/youtube.readonly", "https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/yt-analytics.readonly"] },
    LinkedIn: { authorizationUrl: "https://www.linkedin.com/oauth/v2/authorization", tokenUrl: "https://www.linkedin.com/oauth/v2/accessToken", scopes: ["openid", "profile", "w_member_social"] },
    X: { authorizationUrl: "https://x.com/i/oauth2/authorize", tokenUrl: "https://api.x.com/2/oauth2/token", scopes: ["tweet.read", "tweet.write", "users.read", "media.write", "offline.access"] },
  };
  return { platform, clientId, clientSecret, ...definitions[platform] };
}

const b64 = (value: Buffer | string) => Buffer.from(value).toString("base64url");
function signingSecret() {
  const secret = env("SOCIAL_OAUTH_STATE_SECRET");
  if (secret.length < 32) throw new Error("social_oauth_state_secret_missing_or_too_short");
  return secret;
}
const stateKey = () => createHash("sha256").update(signingSecret()).digest();
function makeState(input: Omit<OAuthState, "version" | "nonce" | "issuedAt" | "expiresAt">, now = Date.now()) {
  const state: OAuthState = { ...input, version: 1, nonce: b64(randomBytes(32)), issuedAt: now, expiresAt: now + STATE_TTL_MS };
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", stateKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(state), "utf8"), cipher.final()]);
  return { state, token: b64(Buffer.concat([iv, cipher.getAuthTag(), ciphertext])) };
}
export function verifySocialOAuthState(value: string, now = Date.now()): OAuthState | null {
  try {
    if (!value || value.length > 4096) return null;
    const encrypted = Buffer.from(value, "base64url");
    if (encrypted.length < 29) return null;
    const decipher = createDecipheriv("aes-256-gcm", stateKey(), encrypted.subarray(0, 12));
    decipher.setAuthTag(encrypted.subarray(12, 28));
    const json = Buffer.concat([decipher.update(encrypted.subarray(28)), decipher.final()]).toString("utf8");
    const state = JSON.parse(json) as Partial<OAuthState>;
    if (state.version !== 1 || !state.platform || !PROVIDERS.includes(state.platform) || !state.userId || !state.workspaceId || !Number.isInteger(state.accountId) || !state.redirectUri || !state.nonce || typeof state.issuedAt !== "number" || typeof state.expiresAt !== "number") return null;
    if (state.issuedAt > now + 30_000 || state.expiresAt <= now || state.expiresAt - state.issuedAt > STATE_TTL_MS) return null;
    return state as OAuthState;
  } catch {
    return null;
  }
}

const stateHash = (state: string) => createHash("sha256").update(state).digest("base64url");
const txCookieName = (platform: SocialProvider) => `tf_oauth_tx_${platform.toLowerCase()}`;
const codeCookieName = (platform: SocialProvider) => `tf_oauth_code_${platform.toLowerCase()}`;
function cookieOptions(req: Request, path: string, maxAge: number) {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production" || req.secure, sameSite: "lax" as const, path, maxAge };
}
function setCookie(res: Response, name: string, value: string, req: Request, path: string, maxAge: number) {
  const options = cookieOptions(req, path, maxAge);
  const attributes = [`${name}=${encodeURIComponent(value)}`, `Path=${options.path}`, `Max-Age=${options.maxAge}`, "HttpOnly", "SameSite=Lax"];
  if (options.secure) attributes.push("Secure");
  res.append("Set-Cookie", attributes.join("; "));
}
function clearCookie(res: Response, name: string, req: Request, path: string) {
  const options = cookieOptions(req, path, 0);
  const attributes = [`${name}=`, `Path=${options.path}`, "Max-Age=0", "HttpOnly", "SameSite=Lax"];
  if (options.secure) attributes.push("Secure");
  res.append("Set-Cookie", attributes.join("; "));
}
function getCookie(req: Request, name: string) {
  const header = req.headers.cookie;
  if (!header) return "";
  try { return parseCookie(header)[name] ?? ""; } catch { return ""; }
}
function appOrigin(req: Request) {
  const configured = env("APP_URL");
  if (process.env.NODE_ENV === "production" && !configured) throw new Error("app_url_required_in_production");
  const parsed = new URL(configured || `${req.protocol}://${req.get("host")}`);
  if (parsed.username || parsed.password || parsed.search || parsed.hash || (parsed.pathname !== "/" && parsed.pathname !== "")) throw new Error("app_url_must_be_an_origin");
  if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:") throw new Error("app_url_must_use_https_in_production");
  return parsed.origin;
}
function callbackUri(platform: SocialProvider, origin: string) {
  return `${origin}${SOCIAL_OAUTH_PROVIDERS[platform].callbackPath}`;
}

function bearerToken(req: Request) {
  const value = req.headers.authorization;
  const match = typeof value === "string" ? /^Bearer\s+(.+)$/i.exec(value.trim()) : null;
  return match?.[1] ?? "";
}
async function authenticateRequest(req: Request): Promise<AuthenticatedRequest | null> {
  const token = bearerToken(req);
  if (!token) return null;
  const url = env("VITE_SUPABASE_URL");
  const key = env("VITE_SUPABASE_PUBLISHABLE_KEY");
  if (!url || !key || /service[_-]?role|sb_secret_/i.test(key)) return null;
  try {
    const client = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user?.id) return null;
    return { client, userId: data.user.id };
  } catch {
    return null;
  }
}

type WorkspaceMember = { workspace_id: string; user_id: string; role: string; status: string; permissions: Record<string, unknown> | null };
type SocialAccountAccessRow = { id: number; workspace_id: string; platform: string };
type AccountAssignment = { workspace_id: string; social_account_id: number; user_id: string; permissions: Record<string, unknown> | null };
export function canManageSocialAccountAccess(input: {
  userId: string;
  workspaceId: string;
  accountId: number;
  platform: SocialProvider;
  member: WorkspaceMember | null;
  account: SocialAccountAccessRow | null;
  assignment: AccountAssignment | null;
}) {
  const { userId, workspaceId, accountId, platform, member, account, assignment } = input;
  if (!member || member.user_id !== userId || member.workspace_id !== workspaceId || member.status !== "active") return false;
  if (!account || account.id !== accountId || account.workspace_id !== workspaceId || account.platform !== platform) return false;
  if (member.role === "owner" || member.role === "admin") return true;
  if (!assignment || assignment.user_id !== userId || assignment.workspace_id !== workspaceId || assignment.social_account_id !== accountId) return false;
  if (member.role === "manager") return true;
  if (member.role !== "va") return false;
  return member.permissions?.manage_social_accounts === true && assignment.permissions?.manage_social_accounts === true;
}
async function assertAccountAccess(auth: AuthenticatedRequest, state: OAuthState) {
  const client = auth.client as any;
  const [memberResult, accountResult] = await Promise.all([
    client.from("workspace_members").select("workspace_id,user_id,role,status,permissions").eq("workspace_id", state.workspaceId).eq("user_id", auth.userId).maybeSingle(),
    client.from("social_accounts").select("id,workspace_id,platform").eq("workspace_id", state.workspaceId).eq("id", state.accountId).maybeSingle(),
  ]);
  if (memberResult.error || accountResult.error || !memberResult.data || !accountResult.data) return false;
  const member = memberResult.data as WorkspaceMember;
  const account = accountResult.data as SocialAccountAccessRow;
  let assignment: AccountAssignment | null = null;
  if (member.role !== "owner" && member.role !== "admin") {
    const { data, error } = await client.from("account_assignments").select("workspace_id,social_account_id,user_id,permissions").eq("workspace_id", state.workspaceId).eq("social_account_id", state.accountId).eq("user_id", auth.userId).maybeSingle();
    if (error) return false;
    assignment = data as AccountAssignment | null;
  }
  return canManageSocialAccountAccess({ userId: auth.userId, workspaceId: state.workspaceId, accountId: state.accountId, platform: state.platform, member, account, assignment });
}

const tokenKey = () => {
  const secret = env("SOCIAL_TOKEN_ENCRYPTION_KEY");
  if (!secret) throw new Error("SOCIAL_TOKEN_ENCRYPTION_KEY is required");
  return createHmac("sha256", "trafficflow-token-key").update(secret).digest();
};
export function encryptSocialToken(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", tokenKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${ciphertext.toString("base64url")}`;
}
export function decryptSocialToken(value: string) {
  const [iv, tag, ciphertext] = value.split(".");
  if (!iv || !tag || !ciphertext) throw new Error("invalid encrypted social token");
  const decipher = createDecipheriv("aes-256-gcm", tokenKey(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
}

async function formPost(url: string, values: Record<string, string>, basic?: [string, string]) {
  const headers: Record<string, string> = { accept: "application/json", "content-type": "application/x-www-form-urlencoded" };
  if (basic) headers.authorization = `Basic ${Buffer.from(`${basic[0]}:${basic[1]}`).toString("base64")}`;
  const response = await fetch(url, { method: "POST", headers, body: new URLSearchParams(values) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`oauth_exchange_${response.status}`);
  return body as Record<string, unknown>;
}
export type RefreshRequest = { url: string; values: Record<string, string>; basic?: [string, string] };
export function buildRefreshRequest(platform: SocialProvider, refreshToken: string): RefreshRequest | null {
  const item = config(platform);
  if (!item || !refreshToken) return null;
  if (platform === "Instagram" || platform === "Facebook" || platform === "Threads") return null;
  if (platform === "TikTok") return { url: item.tokenUrl, values: { client_key: item.clientId, client_secret: item.clientSecret, grant_type: "refresh_token", refresh_token: refreshToken } };
  if (platform === "X") return { url: item.tokenUrl, values: { refresh_token: refreshToken, grant_type: "refresh_token" }, basic: [item.clientId, item.clientSecret] };
  return { url: item.tokenUrl, values: { client_id: item.clientId, client_secret: item.clientSecret, grant_type: "refresh_token", refresh_token: refreshToken } };
}
async function refreshAccessToken(platform: SocialProvider, refreshToken: string) {
  const request = buildRefreshRequest(platform, refreshToken);
  if (!request) throw new Error(`oauth_refresh_not_supported_${platform}`);
  const body = await formPost(request.url, request.values, request.basic);
  const accessToken = String(body.access_token ?? "");
  if (!accessToken) throw new Error(`oauth_refresh_access_token_missing_${platform}`);
  return { accessToken, refreshToken: body.refresh_token ? String(body.refresh_token) : refreshToken, expiresAt: typeof body.expires_in === "number" ? new Date(Date.now() + body.expires_in * 1000).toISOString() : null, refreshTokenExpiresAt: typeof body.refresh_token_expires_in === "number" ? new Date(Date.now() + body.refresh_token_expires_in * 1000).toISOString() : null };
}
export async function refreshExpiringSocialTokens(adminOverride?: NonNullable<ReturnType<typeof getSupabaseAdmin>>) {
  const admin = adminOverride ?? getSupabaseAdmin();
  if (!admin) throw new Error("supabase_admin_not_configured");
  const threshold = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const { data: accounts, error } = await (admin.from("social_accounts") as any).select("id,platform,access_token_encrypted,refresh_token_encrypted,token_expires_at").eq("connection_status", "connected").not("refresh_token_encrypted", "is", null).lte("token_expires_at", threshold).limit(100);
  if (error) throw error;
  const summary = { checked: (accounts ?? []).length, refreshed: 0, reauthorizationRequired: 0, skipped: 0 };
  for (const account of (accounts ?? []) as any[]) {
    try {
      const refreshed = await refreshAccessToken(account.platform as SocialProvider, decryptSocialToken(String(account.refresh_token_encrypted)));
      const update = { access_token_encrypted: encryptSocialToken(refreshed.accessToken), refresh_token_encrypted: encryptSocialToken(refreshed.refreshToken), token_expires_at: refreshed.expiresAt, refresh_token_expires_at: refreshed.refreshTokenExpiresAt, token_refreshed_at: new Date().toISOString(), oauth_last_error: null, connection_status: "connected" };
      const { error: updateError } = await (admin.from("social_accounts") as any).update(update).eq("id", account.id).eq("connection_status", "connected");
      if (updateError) throw updateError;
      summary.refreshed++;
    } catch (cause) {
      const safeMessage = cause instanceof Error ? cause.message.replace(/(access_token|refresh_token|client_secret|client_key)=[^&\s]+/gi, "$1=[redacted]").slice(0, 300) : "oauth_refresh_failed";
      await (admin.from("social_accounts") as any).update({ connection_status: "error", oauth_last_error: safeMessage }).eq("id", account.id);
      summary.reauthorizationRequired++;
      console.error("[Social OAuth] refresh failed", account.id, account.platform, safeMessage);
    }
  }
  return summary;
}

async function exchange(platform: SocialProvider, code: string, redirectUri: string, verifier?: string) {
  const item = config(platform);
  if (!item) throw new Error(`oauth_not_configured_${platform}`);
  let body: Record<string, unknown>;
  if (platform === "TikTok") body = await formPost(item.tokenUrl, { client_key: item.clientId, client_secret: item.clientSecret, code, grant_type: "authorization_code", redirect_uri: redirectUri });
  else if (platform === "X") body = await formPost(item.tokenUrl, { client_id: item.clientId, code, grant_type: "authorization_code", redirect_uri: redirectUri, code_verifier: verifier ?? "" }, [item.clientId, item.clientSecret]);
  else body = await formPost(item.tokenUrl, { client_id: item.clientId, client_secret: item.clientSecret, code, grant_type: "authorization_code", redirect_uri: redirectUri });
  const accessToken = String(body.access_token ?? "");
  if (!accessToken) throw new Error(`oauth_access_token_missing_${platform}`);
  return { body, accessToken, refreshToken: body.refresh_token ? String(body.refresh_token) : null, expiresAt: typeof body.expires_in === "number" ? new Date(Date.now() + body.expires_in * 1000).toISOString() : null };
}
async function identity(platform: SocialProvider, token: string, tokenBody: Record<string, unknown>) {
  const get = async (url: string) => {
    const response = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error(`social_identity_${response.status}`);
    return response.json() as Promise<any>;
  };
  if (platform === "YouTube") { const body = await get("https://www.googleapis.com/youtube/v3/channels?part=id,snippet&mine=true"); return { id: String(body.items?.[0]?.id ?? ""), handle: String(body.items?.[0]?.snippet?.title ?? "YouTube") }; }
  if (platform === "LinkedIn") { const body = await get("https://api.linkedin.com/v2/userinfo"); return { id: String(body.sub ?? ""), handle: String(body.name ?? "LinkedIn") }; }
  if (platform === "X") {
    let body: any;
    try {
      body = await get("https://api.x.com/2/users/me?user.fields=public_metrics");
    } catch {
      body = await get("https://api.x.com/2/users/me");
    }
    const followers = body.data?.public_metrics?.followers_count;
    return {
      id: String(body.data?.id ?? ""),
      handle: String(body.data?.username ?? "X"),
      followers: typeof followers === "number" ? followers : undefined,
    };
  }
  if (platform === "TikTok") return { id: String(tokenBody.open_id ?? ""), handle: String(tokenBody.open_id ?? "TikTok") };
  if (platform === "Threads") { const body = await get("https://graph.threads.com/v1.0/me?fields=id,username"); return { id: String(body.id ?? tokenBody.user_id ?? ""), handle: String(body.username ?? "Threads") }; }
  if (platform === "Instagram") { const body = await get("https://graph.instagram.com/v24.0/me?fields=user_id,username"); return { id: String(body.user_id ?? body.id ?? ""), handle: String(body.username ?? "Instagram") }; }
  const body = await get(`https://graph.facebook.com/${API_VERSION}/me/accounts?fields=id,name,access_token,tasks`);
  const page = body.data?.find((item: any) => Array.isArray(item.tasks) && item.tasks.includes("CREATE_CONTENT")) ?? body.data?.[0];
  return { id: String(page?.id ?? ""), handle: String(page?.name ?? "Facebook"), accessToken: page?.access_token ? String(page.access_token) : undefined };
}

export function isSocialOAuthConfigured(provider: SocialProvider) { return Boolean(config(provider)); }
export function socialOAuthProviders() { return PROVIDERS.map(platform => ({ platform, configured: isSocialOAuthConfigured(platform) })); }
function platformFromParam(value: string): SocialProvider | null { return PROVIDERS.find(platform => platform.toLowerCase() === value.toLowerCase()) ?? null; }
function returnUrl(origin: string, params: Record<string, string>) {
  const url = new URL("/comptes", origin);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.toString();
}
function safeJsonError(res: Response, status: number, error: string) {
  res.setHeader("Cache-Control", "no-store");
  res.status(status).json({ error });
}

export function registerSocialOAuthRoutes(app: Application) {
  app.get("/api/social/oauth/:platform/start", async (req: Request, res: Response) => {
    const platform = platformFromParam(req.params.platform);
    if (!platform) return safeJsonError(res, 404, "unsupported_social_platform");
    const auth = await authenticateRequest(req);
    if (!auth) return safeJsonError(res, bearerToken(req) ? 401 : 401, "supabase_auth_required");
    const workspaceId = typeof req.query.workspaceId === "string" ? req.query.workspaceId : "";
    const accountId = Number(req.query.accountId);
    if (!workspaceId || !Number.isInteger(accountId) || accountId <= 0) return safeJsonError(res, 400, "workspace_and_account_required");
    const item = config(platform);
    if (!item) return safeJsonError(res, 503, "oauth_provider_not_configured");
    try {
      const origin = appOrigin(req);
      const redirectUri = callbackUri(platform, origin);
      const state = makeState({ platform, userId: auth.userId, workspaceId, accountId, redirectUri });
      if (!(await assertAccountAccess(auth, state.state))) return safeJsonError(res, 403, "social_account_access_denied");
      const verifier = platform === "X" ? b64(randomBytes(32)) : "";
      const tx = b64(JSON.stringify({ nonce: state.state.nonce, stateHash: stateHash(state.token), verifier }));
      const url = new URL(item.authorizationUrl);
      if (platform === "TikTok") url.searchParams.set("client_key", item.clientId);
      else url.searchParams.set("client_id", item.clientId);
      url.searchParams.set("redirect_uri", redirectUri);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("scope", item.scopes.join(" "));
      url.searchParams.set("state", state.token);
      if (platform === "YouTube") { url.searchParams.set("access_type", "offline"); url.searchParams.set("prompt", "consent"); }
      if (platform === "X") {
        url.searchParams.set("code_challenge", b64(createHash("sha256").update(verifier).digest()));
        url.searchParams.set("code_challenge_method", "S256");
      }
      setCookie(res, txCookieName(platform), tx, req, `/api/social/oauth/${platform}/callback`, Math.floor(STATE_TTL_MS / 1000));
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({ authorizationUrl: url.toString(), redirectUri });
    } catch (error) {
      const code = error instanceof Error ? error.message : "oauth_start_failed";
      if (code === "app_url_required_in_production" || code.startsWith("app_url_")) return safeJsonError(res, 503, code);
      if (code === "social_oauth_state_secret_missing_or_too_short") return safeJsonError(res, 503, "social_oauth_state_secret_missing_or_too_short");
      console.error("[Social OAuth] start failed", platform, code);
      safeJsonError(res, 500, "social_oauth_start_failed");
    }
  });

  app.get("/api/social/oauth/:platform/callback", (req: Request, res: Response) => {
    const platform = platformFromParam(req.params.platform);
    if (!platform) return safeJsonError(res, 404, "unsupported_social_platform");
    const origin = (() => { try { return appOrigin(req); } catch { return ""; } })();
    if (!origin) return safeJsonError(res, 503, "social_oauth_app_url_invalid");
    const stateToken = typeof req.query.state === "string" ? req.query.state : "";
    const state = stateToken ? verifySocialOAuthState(stateToken) : null;
    const txName = txCookieName(platform);
    const txValue = getCookie(req, txName);
    let tx: OAuthTransaction | null = null;
    try { tx = JSON.parse(Buffer.from(txValue, "base64url").toString("utf8")) as OAuthTransaction; } catch { tx = null; }
    const validTx = Boolean(state && state.platform === platform && tx && tx.nonce === state.nonce && tx.stateHash === stateHash(stateToken) && state.redirectUri === callbackUri(platform, origin));
    clearCookie(res, txName, req, `/api/social/oauth/${platform}/callback`);
    if (!validTx || !state || !tx) return safeJsonError(res, 400, "invalid_or_expired_social_oauth_state");
    const providerError = typeof req.query.error === "string";
    const code = typeof req.query.code === "string" ? req.query.code : "";
    if (providerError || !code) return res.redirect(302, returnUrl(origin, { oauth: "error", platform, reason: providerError ? "provider_denied" : "authorization_code_missing" }));
    const codeCookie = b64(JSON.stringify({ code, state: stateToken, verifier: tx.verifier ?? "" }));
    setCookie(res, codeCookieName(platform), codeCookie, req, `/api/social/oauth/${platform}/complete`, CODE_COOKIE_TTL_SECONDS);
    res.setHeader("Cache-Control", "no-store");
    res.redirect(302, returnUrl(origin, { oauth: "ready", platform }));
  });

  app.post("/api/social/oauth/:platform/complete", async (req: Request, res: Response) => {
    const platform = platformFromParam(req.params.platform);
    if (!platform) return safeJsonError(res, 404, "unsupported_social_platform");
    const auth = await authenticateRequest(req);
    if (!auth) return safeJsonError(res, 401, "supabase_auth_required");
    const codeName = codeCookieName(platform);
    const codeCookie = getCookie(req, codeName);
    clearCookie(res, codeName, req, `/api/social/oauth/${platform}/complete`);
    let handoff: OAuthHandoff | null = null;
    try { handoff = JSON.parse(Buffer.from(codeCookie, "base64url").toString("utf8")) as OAuthHandoff; } catch { handoff = null; }
    const state = handoff?.state ? verifySocialOAuthState(handoff.state) : null;
    if (!handoff?.code || !state || state.platform !== platform) return safeJsonError(res, 400, "social_oauth_handoff_missing_or_expired");
    if (state.userId !== auth.userId) return safeJsonError(res, 403, "social_oauth_user_mismatch");
    if (!(await assertAccountAccess(auth, state))) return safeJsonError(res, 403, "social_account_access_denied");
    const item = config(platform);
    if (!item) return safeJsonError(res, 503, "oauth_provider_not_configured");
    try {
      const exchanged = await exchange(platform, handoff.code, state.redirectUri, handoff.verifier);
      const socialIdentity = await identity(platform, exchanged.accessToken, exchanged.body);
      if (!socialIdentity.id) throw new Error("social_identity_missing");
      const tokenToStore = socialIdentity.accessToken ?? exchanged.accessToken;
      const update = {
        connection_status: "connected",
        connected_at: new Date().toISOString(),
        handle: socialIdentity.handle,
        oauth_provider: platform,
        provider_account_id: socialIdentity.id,
        access_token_encrypted: encryptSocialToken(tokenToStore),
        refresh_token_encrypted: exchanged.refreshToken ? encryptSocialToken(exchanged.refreshToken) : null,
        token_expires_at: exchanged.expiresAt,
        refresh_token_expires_at: typeof exchanged.body.refresh_token_expires_in === "number" ? new Date(Date.now() + Number(exchanged.body.refresh_token_expires_in) * 1000).toISOString() : null,
        oauth_last_error: null,
        token_refreshed_at: null,
        oauth_scopes: Array.isArray(exchanged.body.scopes) ? exchanged.body.scopes.join(" ") : String(exchanged.body.scope ?? exchanged.body.scopes ?? ""),
        ...("followers" in socialIdentity && typeof socialIdentity.followers === "number" ? { followers: socialIdentity.followers } : {}),
      } as any;
      const { data, error } = await (auth.client.from("social_accounts") as any).update(update)
        .eq("workspace_id", state.workspaceId).eq("id", state.accountId).eq("platform", platform).select("id").maybeSingle();
      if (error || !data) throw new Error("social_account_update_denied");
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({ ok: true, platform, accountId: state.accountId });
    } catch (error) {
      const code = error instanceof Error ? error.message : "unknown";
      console.error("[Social OAuth] completion failed", platform, code.slice(0, 100));
      safeJsonError(res, 502, code.startsWith("oauth_not_configured") ? "oauth_provider_not_configured" : "social_oauth_completion_failed");
    }
  });
}

export async function getSocialCredentials(account: any) {
  if (!account.access_token_encrypted) throw new Error("social_account_not_connected");
  return { accessToken: decryptSocialToken(account.access_token_encrypted), refreshToken: account.refresh_token_encrypted ? decryptSocialToken(account.refresh_token_encrypted) : null };
}
