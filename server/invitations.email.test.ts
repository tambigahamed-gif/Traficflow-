import { afterEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

const workspaceId = "00000000-0000-4000-8000-000000000001";
const invitationId = "00000000-0000-4000-8000-000000000002";
const testUserId = "00000000-0000-4000-8000-000000000003";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function createContext(rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: null | { message: string } }>): TrpcContext {
  const supabase = {
    from: (table: string) => {
      if (table !== "workspaces") throw new Error("unexpected_table");
      return {
        select: () => ({
          eq: () => ({ maybeSingle: async () => ({ data: { name: "Studio <Nord>" }, error: null }) }),
        }),
      };
    },
    rpc,
  } as unknown as NonNullable<TrpcContext["supabase"]>;

  return {
    user: {
      id: 1,
      openId: testUserId,
      email: "admin@example.test",
      name: "Camille",
      loginMethod: "supabase",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    authId: testUserId,
    isSuperAdmin: false,
    supabase,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

function configureEmail() {
  vi.stubEnv("APP_URL", "https://trafficflow.example");
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("RESEND_API_KEY", "re_test_key_not_real");
  vi.stubEnv("INVITATION_EMAIL_FROM", "TrafficFlow <invites@example.test>");
}

describe("workspace invitations email delivery", () => {
  it("sends a one-time link while storing only its SHA-256 hash and returning no token", async () => {
    configureEmail();
    const calls: { name: string; args: Record<string, unknown> }[] = [];
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body)) as { to: string[]; html: string; text: string };
      expect(payload.to).toEqual(["member@example.test"]);
      expect(payload.html).toContain("Studio &lt;Nord&gt;");
      expect(init?.headers).toMatchObject({ "Idempotency-Key": `trafficflow-invitation-${invitationId}` });
      return new Response(JSON.stringify({ id: "email-id" }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const context = createContext(async (name, args) => {
      calls.push({ name, args });
      return { data: invitationId, error: null };
    });
    const caller = appRouter.createCaller(context);
    const result = await caller.workspace.invite({
      workspaceId,
      email: "Member@Example.Test",
      role: "manager",
      permissions: {},
    });

    expect(result).toEqual({ id: invitationId, emailSubmitted: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.name).toBe("trafficflow_create_invitation");
    expect(calls[0]?.args.p_email).toBe("member@example.test");
    const tokenHash = String(calls[0]?.args.p_token_hash);
    expect(tokenHash).toMatch(/^[a-f0-9]{64}$/);
    const sentBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as { html: string; text: string };
    const rawToken = decodeURIComponent(sentBody.text.match(/invite=([a-f0-9]{64})/)?.[1] ?? "");
    expect(rawToken).toMatch(/^[a-f0-9]{64}$/);
    expect(createHash("sha256").update(rawToken).digest("hex")).toBe(tokenHash);
    expect(JSON.stringify(result)).not.toContain(rawToken);
  });

  it("revokes the reserved seat when the provider rejects the send", async () => {
    configureEmail();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("private provider error", { status: 403 })));
    const calls: string[] = [];
    const context = createContext(async name => {
      calls.push(name);
      return { data: name === "trafficflow_create_invitation" ? invitationId : null, error: null };
    });
    const caller = appRouter.createCaller(context);

    await expect(caller.workspace.invite({ workspaceId, email: "member@example.test", role: "va", permissions: {} }))
      .rejects.toMatchObject({ code: "PRECONDITION_FAILED", message: expect.not.stringContaining("private provider error") });
    expect(calls).toEqual(["trafficflow_create_invitation", "trafficflow_revoke_invitation"]);
  });

  it("revokes the invitation and does not call the provider when configuration is missing", async () => {
    vi.stubEnv("APP_URL", "https://trafficflow.example");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("INVITATION_EMAIL_FROM", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const calls: string[] = [];
    const context = createContext(async name => {
      calls.push(name);
      return { data: name === "trafficflow_create_invitation" ? invitationId : null, error: null };
    });

    await expect(appRouter.createCaller(context).workspace.invite({
      workspaceId,
      email: "member@example.test",
      role: "admin",
      permissions: {},
    })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(calls).toEqual(["trafficflow_create_invitation", "trafficflow_revoke_invitation"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
