import { createCipheriv, createHash, randomBytes } from "node:crypto";
import type { Application, Request, Response } from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canManageSocialAccountAccess, registerSocialOAuthRoutes, verifySocialOAuthState } from "./integrations/social-oauth";

const originalStateSecret = process.env.SOCIAL_OAUTH_STATE_SECRET;

beforeEach(() => {
  process.env.SOCIAL_OAUTH_STATE_SECRET = "test-only-social-oauth-state-secret-with-more-than-32-characters";
});

afterEach(() => {
  if (originalStateSecret === undefined) delete process.env.SOCIAL_OAUTH_STATE_SECRET;
  else process.env.SOCIAL_OAUTH_STATE_SECRET = originalStateSecret;
  vi.restoreAllMocks();
});

function createState(overrides: Record<string, unknown> = {}) {
  const now = Date.now();
  const state = {
    version: 1,
    platform: "X",
    userId: "00000000-0000-4000-8000-000000000001",
    workspaceId: "00000000-0000-4000-8000-000000000002",
    accountId: 17,
    redirectUri: "https://trafficflow.example/api/social/oauth/X/callback",
    nonce: "test-nonce-unpredictable-value",
    issuedAt: now,
    expiresAt: now + 600_000,
    ...overrides,
  };
  const iv = randomBytes(12);
  const key = createHash("sha256").update(process.env.SOCIAL_OAUTH_STATE_SECRET!).digest();
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(state), "utf8"), cipher.final()]);
  return { state, token: Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64url") };
}

function captureRoutes() {
  const routes = new Map<string, (...args: any[]) => unknown>();
  const app = {
    get(path: string, handler: (...args: any[]) => unknown) { routes.set(`GET ${path}`, handler); return this; },
    post(path: string, handler: (...args: any[]) => unknown) { routes.set(`POST ${path}`, handler); return this; },
  } as unknown as Application;
  registerSocialOAuthRoutes(app);
  return routes;
}

function fakeResponse() {
  const result: { statusCode: number; body?: unknown; location?: string; cookies: string[] } = { statusCode: 200, cookies: [] };
  const response = {
    status(code: number) { result.statusCode = code; return this; },
    json(body: unknown) { result.body = body; return this; },
    append(name: string, value: string) { if (name.toLowerCase() === "set-cookie") result.cookies.push(value); return this; },
    setHeader() { return this; },
    redirect(code: number, location: string) { result.statusCode = code; result.location = location; return this; },
  } as unknown as Response;
  return { response, result };
}

function callbackRequest(state: string, cookie: string) {
  return {
    params: { platform: "X" },
    query: { state, code: "provider-code" },
    headers: cookie ? { cookie } : {},
    protocol: "https",
    secure: true,
    get(name: string) { return name.toLowerCase() === "host" ? "trafficflow.example" : undefined; },
  } as unknown as Request;
}

describe("social OAuth authorization and CSRF", () => {
  it("rejects the start route without a Supabase bearer session", async () => {
    const routes = captureRoutes();
    const handler = routes.get("GET /api/social/oauth/:platform/start")!;
    const req = {
      params: { platform: "X" },
      query: { workspaceId: "00000000-0000-4000-8000-000000000002", accountId: "17" },
      headers: {},
    } as unknown as Request;
    const { response, result } = fakeResponse();
    await handler(req, response);
    expect(result.statusCode).toBe(401);
    expect(result.body).toEqual({ error: "supabase_auth_required" });
  });

  it("validates the signed state and rejects expiration, future issue times, and a bad signature", () => {
    const valid = createState();
    expect(verifySocialOAuthState(valid.token)).toMatchObject({ userId: valid.state.userId, workspaceId: valid.state.workspaceId });
    expect(verifySocialOAuthState(valid.token, valid.state.expiresAt + 1)).toBeNull();
    const future = createState({ issuedAt: Date.now() + 60_000, expiresAt: Date.now() + 660_000 });
    expect(verifySocialOAuthState(future.token)).toBeNull();
    const altered = Buffer.from(valid.token, "base64url");
    altered[altered.length - 1] ^= 1;
    expect(verifySocialOAuthState(altered.toString("base64url"))).toBeNull();
    delete process.env.SOCIAL_OAUTH_STATE_SECRET;
    expect(verifySocialOAuthState(valid.token)).toBeNull();
  });

  it("requires the exact Workspace member and account assignment permissions", () => {
    const base = {
      userId: "member-1",
      workspaceId: "workspace-1",
      accountId: 17,
      platform: "X" as const,
      member: { workspace_id: "workspace-1", user_id: "member-1", role: "va", status: "active", permissions: { manage_social_accounts: true } },
      account: { id: 17, workspace_id: "workspace-1", platform: "X" },
      assignment: { workspace_id: "workspace-1", social_account_id: 17, user_id: "member-1", permissions: { manage_social_accounts: true } },
    };
    expect(canManageSocialAccountAccess(base)).toBe(true);
    expect(canManageSocialAccountAccess({ ...base, workspaceId: "foreign-workspace" })).toBe(false);
    expect(canManageSocialAccountAccess({ ...base, account: { ...base.account, id: 18 } })).toBe(false);
    expect(canManageSocialAccountAccess({ ...base, member: { ...base.member, permissions: { manage_social_accounts: false } } })).toBe(false);
    expect(canManageSocialAccountAccess({ ...base, assignment: { ...base.assignment, permissions: { manage_social_accounts: false } } })).toBe(false);
    expect(canManageSocialAccountAccess({ ...base, member: { ...base.member, status: "suspended" } })).toBe(false);
  });

  it("rejects an OAuth callback replay after the browser-bound transaction cookie is consumed", async () => {
    const { token, state } = createState();
    const transaction = Buffer.from(JSON.stringify({ nonce: state.nonce, stateHash: createHash("sha256").update(token).digest("base64url"), verifier: "" })).toString("base64url");
    const cookie = `tf_oauth_tx_x=${encodeURIComponent(transaction)}`;
    const handler = captureRoutes().get("GET /api/social/oauth/:platform/callback")!;
    const first = fakeResponse();
    await handler(callbackRequest(token, cookie), first.response);
    expect(first.result.statusCode).toBe(302);
    expect(first.result.location).toContain("oauth=ready");
    expect(first.result.cookies.some(value => value.includes("tf_oauth_tx_x=") && value.includes("Max-Age=0"))).toBe(true);

    const replay = fakeResponse();
    await handler(callbackRequest(token, ""), replay.response);
    expect(replay.result.statusCode).toBe(400);
    expect(replay.result.body).toEqual({ error: "invalid_or_expired_social_oauth_state" });
  });
});
