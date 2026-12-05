import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";

const authId = "00000000-0000-4000-8000-000000000021";
const ordinaryUser: NonNullable<TrpcContext["user"]> = {
  id: 21,
  openId: "support-requester",
  name: "Support Requester",
  email: "requester@example.com",
  loginMethod: "supabase",
  role: "user",
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

function context(overrides: Partial<TrpcContext> = {}): TrpcContext {
  return {
    user: null,
    authId: null,
    isSuperAdmin: false,
    supabase: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
    ...overrides,
  };
}

describe("support.createTicket authorization", () => {
  it("rejects an anonymous request", async () => {
    await expect(appRouter.createCaller(context()).support.createTicket({
      subject: "Besoin d’aide",
      message: "Je ne peux pas charger mes publications.",
    })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("does not accept requester identity or priority from the client", async () => {
    const caller = appRouter.createCaller(context({ user: ordinaryUser, authId }));
    await expect(caller.support.createTicket({
      subject: "Besoin d’aide",
      message: "Je ne peux pas charger mes publications.",
      requester_user_id: "00000000-0000-4000-8000-000000000099",
      priority: "urgent",
    } as never)).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("uses the authenticated identity and normal priority for the inserted ticket", async () => {
    const single = vi.fn().mockResolvedValue({
      data: { id: "ticket-1", subject: "Besoin d’aide", status: "open", created_at: "2026-12-05T12:00:00.000Z" },
      error: null,
    });
    const select = vi.fn(() => ({ single }));
    const insert = vi.fn(() => ({ select }));
    const from = vi.fn(() => ({ insert }));
    const supabase = { from } as unknown as NonNullable<TrpcContext["supabase"]>;
    const caller = appRouter.createCaller(context({ user: ordinaryUser, authId, supabase }));

    const result = await caller.support.createTicket({
      subject: "  Besoin d’aide  ",
      message: "  Je ne peux pas charger mes publications.  ",
    });

    expect(from).toHaveBeenCalledWith("support_tickets");
    expect(insert).toHaveBeenCalledWith({
      created_by: authId,
      requester_user_id: authId,
      subject: "Besoin d’aide",
      message: "Je ne peux pas charger mes publications.",
      priority: "normal",
    });
    expect(result).toEqual({ id: "ticket-1", status: "open", createdAt: "2026-12-05T12:00:00.000Z" });
  });
});
