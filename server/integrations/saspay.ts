import { createHmac, timingSafeEqual } from "node:crypto";

const DEFAULT_API_BASE_URL = "https://api.saspay.me/api/v1";
const SANDBOX_API_BASE_URL = "https://sandbox-api.saspay.me/api/v1";
const MAX_WEBHOOK_AGE_SECONDS = 300;
const USD_CENTS = /^\d+(?:\.\d{1,2})?$/;
const TRAFFICFLOW_DESCRIPTION = /^TrafficFlow (standard|pro|business) (TF-[A-F0-9]{32})$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type SaspayConfigStatus = {
  configured: boolean;
  missing: string[];
  error?: string;
};

export function getSaspayConfigStatus(
  env: NodeJS.ProcessEnv = process.env,
): SaspayConfigStatus {
  const required = ["SASPAY_API_KEY", "SASPAY_WEBHOOK_SECRET", "APP_URL"] as const;
  const missing = required.filter(name => !env[name]?.trim());
  const key = env.SASPAY_API_KEY?.trim() ?? "";
  const keyMode = key.startsWith("sk_test_") ? "test" : key.startsWith("sk_live_") ? "live" : null;
  if (key && !keyMode) {
    return { configured: false, missing, error: "SASPAY_API_KEY doit être une clé SasPay sk_test_… ou sk_live_…." };
  }
  if (env.APP_URL?.trim() && !isAllowedAppUrl(env.APP_URL.trim())) {
    return {
      configured: false,
      missing,
      error: "APP_URL doit être une origine HTTPS publique (HTTP est autorisé uniquement en local).",
    };
  }
  return { configured: missing.length === 0, missing };
}

export function assertSaspayConfigured(env: NodeJS.ProcessEnv = process.env): void {
  const status = getSaspayConfigStatus(env);
  if (!status.configured) {
    const details = status.error ?? `variables manquantes : ${status.missing.join(", ")}`;
    throw new Error(`SASPAY_NOT_CONFIGURED: ${details}`);
  }
}

function resolveApiBaseUrl(env: NodeJS.ProcessEnv): string {
  const key = env.SASPAY_API_KEY?.trim() ?? "";
  const keyMode = key.startsWith("sk_test_") ? "test" : key.startsWith("sk_live_") ? "live" : null;
  if (!keyMode) throw new Error("SASPAY_INVALID_API_KEY_MODE");
  return keyMode === "test" ? SANDBOX_API_BASE_URL : DEFAULT_API_BASE_URL;
}

function isAllowedAppUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const isLocal = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
    return (url.protocol === "https:" || (isLocal && url.protocol === "http:")) &&
      !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash;
  } catch {
    return false;
  }
}

export const SASPAY_ADAPTER_IMPLEMENTED = true;

export type CheckoutRequest = {
  reference: string;
  amountUsd: number;
  planCode: "standard" | "pro" | "business";
  customerEmail: string;
  customerName: string;
  returnUrl: string;
};

export type CheckoutResult = {
  redirectUrl: string;
  providerSessionId: string;
};

function decimalUsd(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) {
    throw new Error("SASPAY_INVALID_AMOUNT");
  }
  return amount.toFixed(2);
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = await response.json();
  } catch {
    throw new Error("SASPAY_INVALID_JSON_RESPONSE");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("SASPAY_INVALID_JSON_RESPONSE");
  }
  return value as Record<string, unknown>;
}

function responseData(payload: Record<string, unknown>): Record<string, unknown> {
  if (payload.success === false) throw new Error("SASPAY_API_REJECTED_REQUEST");
  const data = payload.data;
  if (data && typeof data === "object" && !Array.isArray(data)) {
    return data as Record<string, unknown>;
  }
  return payload;
}

function isSaspayCheckoutUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      (url.hostname === "saspay.me" || url.hostname.endsWith(".saspay.me")) &&
      !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function createSaspayCheckout(
  request: CheckoutRequest,
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<CheckoutResult> {
  assertSaspayConfigured(env);
  if (!/^[A-Z0-9-]{8,64}$/.test(request.reference)) throw new Error("SASPAY_INVALID_REFERENCE");
  if (!request.customerEmail.trim() || !request.customerName.trim()) throw new Error("SASPAY_CUSTOMER_REQUIRED");
  if (!isAllowedReturnUrl(request.returnUrl, env.APP_URL!.trim())) throw new Error("SASPAY_INVALID_RETURN_URL");

  const baseUrl = resolveApiBaseUrl(env)!;
  const description = `TrafficFlow ${request.planCode} ${request.reference}`;
  const response = await fetchImpl(`${baseUrl}/checkout-sessions/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.SASPAY_API_KEY!.trim()}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      amount: decimalUsd(request.amountUsd),
      currency: "USD",
      description,
      customer_email: request.customerEmail.trim(),
      customer_name: request.customerName.trim(),
      return_url: request.returnUrl,
      metadata: {
        source: "trafficflow",
        trafficflow_reference: request.reference,
        plan_code: request.planCode,
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });

  const payload = await readJson(response);
  if (!response.ok) throw new Error(`SASPAY_CHECKOUT_HTTP_${response.status}`);
  const data = responseData(payload);
  const id = typeof data.id === "string" ? data.id : "";
  const checkoutUrl = typeof data.checkout_url === "string" ? data.checkout_url : "";
  if (!UUID.test(id) || !checkoutUrl || !isSaspayCheckoutUrl(checkoutUrl)) {
    throw new Error("SASPAY_INVALID_CHECKOUT_RESPONSE");
  }
  return { redirectUrl: checkoutUrl, providerSessionId: id };
}

export type SaspayWebhookEvent = {
  eventType: string;
  eventId: string;
  providerTransactionId: string | null;
};

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string | null {
  const value = headers[name.toLowerCase()] ?? headers[name];
  if (Array.isArray(value)) return value.length === 1 ? value[0] ?? null : null;
  return value ?? null;
}

export function verifySaspayWebhook(
  rawBody: Buffer,
  headers: Record<string, string | string[] | undefined>,
  env: NodeJS.ProcessEnv = process.env,
  nowMs = Date.now(),
): SaspayWebhookEvent | null {
  const secret = env.SASPAY_WEBHOOK_SECRET?.trim();
  const signature = getHeader(headers, "x-webhook-signature");
  const timestamp = getHeader(headers, "x-webhook-timestamp");
  const headerEvent = getHeader(headers, "x-webhook-event");
  if (!secret || !signature || !timestamp || !headerEvent || !/^\d{1,12}$/.test(timestamp)) return null;
  if (!/^[0-9a-f]{64}$/.test(signature)) return null;

  const seconds = Number(timestamp);
  const nowSeconds = Math.floor(nowMs / 1000);
  if (!Number.isSafeInteger(seconds) || Math.abs(nowSeconds - seconds) > MAX_WEBHOOK_AGE_SECONDS) return null;

  const expected = createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest();
  const received = Buffer.from(signature, "hex");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const envelope = parsed as Record<string, unknown>;
  if (envelope.event !== headerEvent || !envelope.data || typeof envelope.data !== "object" || Array.isArray(envelope.data)) return null;
  const data = envelope.data as Record<string, unknown>;
  const eventType = String(envelope.event);
  const transactionId = typeof data.id === "string" ? data.id : "";
  const terminalTransactionEvent = ["transaction.success", "transaction.failed"].includes(eventType);
  if (terminalTransactionEvent && !UUID.test(transactionId)) return null;
  return {
    eventType,
    eventId: terminalTransactionEvent ? `saspay:${eventType}:${transactionId}` : `saspay:${eventType}`,
    providerTransactionId: terminalTransactionEvent ? transactionId : null,
  };
}

export type SaspayVerifiedPayment = {
  id: string;
  status: string;
  currency: string;
  requestedAmount: string;
  description: string;
  transactionType?: string;
  flowDirection?: string;
};

export async function verifySaspayPayment(
  paymentId: string,
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<SaspayVerifiedPayment> {
  assertSaspayConfigured(env);
  if (!UUID.test(paymentId)) throw new Error("SASPAY_INVALID_PAYMENT_ID");
  const baseUrl = resolveApiBaseUrl(env)!;
  const response = await fetchImpl(`${baseUrl}/payments/${encodeURIComponent(paymentId)}/verify/`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${env.SASPAY_API_KEY!.trim()}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(10_000),
  });
  const payload = await readJson(response);
  if (!response.ok) throw new Error(`SASPAY_VERIFY_HTTP_${response.status}`);
  const data = responseData(payload);
  const id = typeof data.id === "string" ? data.id : paymentId;
  const status = typeof data.status === "string" ? data.status : "";
  const currency = typeof data.currency === "string" ? data.currency : "";
  const requestedAmount = typeof data.requested_amount === "string" ? data.requested_amount : "";
  const description = typeof data.description === "string" ? data.description : "";
  if (id !== paymentId || !["PENDING", "SUCCESS", "FAILED"].includes(status) ||
      !currency || !USD_CENTS.test(requestedAmount) || !description) {
    throw new Error("SASPAY_INVALID_VERIFY_RESPONSE");
  }
  return {
    id,
    status,
    currency,
    requestedAmount,
    description,
    transactionType: typeof data.transaction_type === "string" ? data.transaction_type : undefined,
    flowDirection: typeof data.flow_direction === "string" ? data.flow_direction : undefined,
  };
}

export type VerifiedWebhook = {
  eventId: string;
  reference: string;
  providerTransactionId: string;
  amountUsd: number;
  success: boolean;
  reason?: string;
};

function amountToCents(amount: string): number | null {
  if (!USD_CENTS.test(amount)) return null;
  const [whole, fraction = ""] = amount.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

export function resolveSaspayPaymentResult(
  event: SaspayWebhookEvent,
  payment: SaspayVerifiedPayment,
): VerifiedWebhook | null {
  if (!event.providerTransactionId || event.providerTransactionId !== payment.id) return null;
  if (payment.currency !== "USD") throw new Error("SASPAY_UNSUPPORTED_PAYMENT_CURRENCY");
  if ((payment.transactionType && payment.transactionType !== "PAIEMENT") ||
      (payment.flowDirection && payment.flowDirection !== "INBOUND")) {
    throw new Error("SASPAY_NOT_AN_INBOUND_PAYMENT");
  }
  const match = TRAFFICFLOW_DESCRIPTION.exec(payment.description);
  if (!match) return null;

  const expectedStatus = event.eventType === "transaction.success"
    ? "SUCCESS"
    : event.eventType === "transaction.failed"
      ? "FAILED"
      : null;
  if (!expectedStatus || payment.status !== expectedStatus) throw new Error("SASPAY_EVENT_STATUS_MISMATCH");
  const cents = amountToCents(payment.requestedAmount);
  if (cents === null) throw new Error("SASPAY_INVALID_PAYMENT_AMOUNT");

  return {
    eventId: event.eventId,
    reference: match[2],
    providerTransactionId: payment.id,
    amountUsd: cents / 100,
    success: payment.status === "SUCCESS",
    reason: payment.status === "SUCCESS" ? undefined : `SasPay ${payment.status.toLowerCase()}`,
  };
}

function isAllowedReturnUrl(value: string, appUrl: string): boolean {
  try {
    const app = new URL(appUrl);
    const target = new URL(value);
    return target.origin === app.origin && target.pathname === "/abonnement";
  } catch {
    return false;
  }
}
