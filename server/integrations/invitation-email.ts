const RESEND_EMAILS_URL = "https://api.resend.com/emails";

export type WorkspaceInvitationEmail = {
  invitationId: string;
  email: string;
  workspaceName: string;
  inviterName: string;
  role: "admin" | "manager" | "va";
  token: string;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]!);
}

function invitationUrl(token: string): string {
  const configuredUrl = process.env.APP_URL?.trim();
  if (!configuredUrl) throw new Error("invitation_email_app_url_missing");

  let base: URL;
  try {
    base = new URL(configuredUrl);
  } catch {
    throw new Error("invitation_email_app_url_invalid");
  }
  if (base.protocol !== "https:" && process.env.NODE_ENV === "production") {
    throw new Error("invitation_email_app_url_must_use_https");
  }
  if (base.username || base.password || base.search || base.hash || (base.pathname !== "/" && base.pathname !== "")) {
    throw new Error("invitation_email_app_url_must_be_origin");
  }

  base.searchParams.set("invite", token);
  return base.toString();
}

export async function sendWorkspaceInvitationEmail(input: WorkspaceInvitationEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.INVITATION_EMAIL_FROM?.trim();
  if (!apiKey || !from) throw new Error("invitation_email_provider_not_configured");

  const url = invitationUrl(input.token);
  const safeWorkspace = escapeHtml(input.workspaceName);
  const safeInviter = escapeHtml(input.inviterName);
  const safeUrl = escapeHtml(url);
  const roleName = input.role === "va" ? "assistant virtuel" : input.role === "manager" ? "manager" : "administrateur";
  const subject = `Invitation à rejoindre ${input.workspaceName} sur TrafficFlow`;
  const text = `${input.inviterName} vous invite à rejoindre le Workspace « ${input.workspaceName} » en tant que ${roleName}.\n\nOuvrir l’invitation (valable 7 jours) : ${url}\n\nConnectez-vous ou créez un compte TrafficFlow avec cette adresse e-mail : ${input.email}.`;
  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#f4f6fb;font-family:Arial,sans-serif;color:#172033"><main style="max-width:560px;margin:32px auto;padding:32px;background:#fff;border-radius:16px"><p style="font-size:13px;letter-spacing:.08em;color:#5b55d6;font-weight:700">TRAFFICFLOW</p><h1 style="font-size:24px">Vous êtes invité(e) à rejoindre un Workspace</h1><p><strong>${safeInviter}</strong> vous invite à rejoindre <strong>${safeWorkspace}</strong> en tant que ${roleName}.</p><p>Cette invitation est liée à ${escapeHtml(input.email)} et expire dans 7 jours.</p><p style="margin:28px 0"><a href="${safeUrl}" style="display:inline-block;padding:13px 20px;background:#5b55d6;color:#fff;text-decoration:none;border-radius:9px;font-weight:700">Accepter l’invitation</a></p><p style="font-size:13px;color:#68738a">Connectez-vous ou créez votre compte avec l’adresse e-mail invitée. Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br><a href="${safeUrl}">${safeUrl}</a></p></main></body></html>`;

  let response: Response;
  try {
    response = await fetch(RESEND_EMAILS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `trafficflow-invitation-${input.invitationId}`,
      },
      body: JSON.stringify({ from, to: [input.email], subject, html, text }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error("invitation_email_delivery_unavailable");
  }

  if (!response.ok) throw new Error("invitation_email_provider_rejected");
}
