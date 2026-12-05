import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";

export const supportRouter = router({
  createTicket: protectedProcedure
    .input(z.object({
      subject: z.string().trim().min(3).max(200),
      message: z.string().trim().min(1).max(10000),
    }).strict())
    .mutation(async ({ ctx, input }) => {
      if (!ctx.authId || !ctx.supabase) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Une session TrafficFlow valide est requise." });
      }

      const { data, error } = await ctx.supabase
        .from("support_tickets" as any)
        .insert({
          created_by: ctx.authId,
          requester_user_id: ctx.authId,
          subject: input.subject,
          message: input.message,
          priority: "normal",
        })
        .select("id, subject, status, created_at")
        .single();

      if (error || !data) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "L’envoi des demandes au support est momentanément indisponible. Réessayez plus tard.",
        });
      }

      const ticket = data as unknown as { id: string; status: string; created_at: string };
      return { id: ticket.id, status: ticket.status, createdAt: ticket.created_at };
    }),
});
