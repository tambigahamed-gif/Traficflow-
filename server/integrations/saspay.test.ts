import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  createSaspayCheckout,
  getSaspayConfigStatus,
  resolveSaspayPaymentResult,
  verifySaspayPayment,
  verifySaspayWebhook,
  type SaspayWebhookEvent,
} from "./saspay";

const txId = "9c3f2a10-4b7e-4f1a-9d2e-9b6a7c1e4a02";
const reference = `TF-${"A".repeat(32)}`;
const baseEnv: NodeJS.ProcessEnv = {
  SASPAY_API_KEY: "sk_test_example",
  SASPAY_WEBHOOK_SECRET: "webhook-secret",
  APP_URL: "https://trafficflow.example",
};

function signedWebhook(
  body: string,
  event = "transaction.success",
  timestamp = "1796742000",
  secret = "webhook-secret",
) {
  const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return {
    body: Buffer.from(body),
    headers: {
      "x-webhook-signature": signature,
      "x-webhook-timestamp": timestamp,
      "x-webhook-event": event,
    },
  };
}

describe("SasPay configuration", () => {
  it("requires only the documented key, webhook secret and public app URL", () => {
    expect(getSaspayConfigStatus(baseEnv)).toEqual({ configured: true, missing: [] });
    expect(getSaspayConfigStatus({ ...baseEnv, SASPAY_WEBHOOK_SECRET: "" })).toMatchObject({
      configured: false,
      missing: ["SASPAY_WEBHOOK_SECRET"],
    });
  });

  it("rejects API keys outside the documented test/live schemes", () => {
    expect(getSaspayConfigStatus({ ...baseEnv, SASPAY_API_KEY: "invalid-key" }).configured).toBe(false);
    expect(getSaspayConfigStatus({ ...baseEnv, SASPAY_API_KEY: "sk_live_example" }).configured).toBe(true);
  });
});

describe("SasPay hosted checkout", () => {
  it("posts a decimal USD amount server-side and accepts only an official hosted checkout URL", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      success: true,
      data: { id: txId, checkout_url: "https://pay.saspay.me/checkout/abc", status: "PENDING" },
    }), { status: 201, headers: { "Content-Type": "application/json" } }));
    const result = await createSaspayCheckout({
      reference,
      amountUsd: 9,
      planCode: "standard",
      customerEmail: "person@example.com",
      customerName: "Person Example",
      returnUrl: `https://trafficflow.example/abonnement?ref=${reference}`,
    }, baseEnv, fetchMock);

    expect(result).toEqual({ redirectUrl: "https://pay.saspay.me/checkout/abc", providerSessionId: txId });
    const request = fetchMock.mock.calls[0];
    expect(request[0]).toBe("https://sandbox-api.saspay.me/api/v1/checkout-sessions/");
    expect(request[1]?.headers).toMatchObject({ Authorization: "Bearer sk_test_example" });
    const body = JSON.parse(String(request[1]?.body));
    expect(body).toMatchObject({ amount: "9.00", currency: "USD", customer_email: "person@example.com" });
    expect(body.description).toBe(`TrafficFlow standard ${reference}`);
  });

  it("rejects invalid return URLs and untrusted checkout URLs", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    await expect(createSaspayCheckout({
      reference,
      amountUsd: 9,
      planCode: "standard",
      customerEmail: "person@example.com",
      customerName: "Person Example",
      returnUrl: "https://attacker.example/abonnement",
    }, baseEnv, fetchMock)).rejects.toThrow("SASPAY_INVALID_RETURN_URL");
    expect(fetchMock).not.toHaveBeenCalled();

    fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: { id: txId, checkout_url: "https://attacker.example/pay" } }), { status: 201 }));
    await expect(createSaspayCheckout({
      reference,
      amountUsd: 9,
      planCode: "standard",
      customerEmail: "person@example.com",
      customerName: "Person Example",
      returnUrl: `https://trafficflow.example/abonnement?ref=${reference}`,
    }, baseEnv, fetchMock)).rejects.toThrow("SASPAY_INVALID_CHECKOUT_RESPONSE");
  });
});

describe("SasPay webhooks", () => {
  const now = 1_796_742_000_000;
  const body = JSON.stringify({ event: "transaction.success", data: { id: txId, status: "SUCCESS" } });

  it("validates the raw body HMAC and timestamp within 300 seconds", () => {
    const valid = signedWebhook(body);
    expect(verifySaspayWebhook(valid.body, valid.headers, baseEnv, now)).toMatchObject({
      eventType: "transaction.success",
      providerTransactionId: txId,
    });
    expect(verifySaspayWebhook(valid.body, valid.headers, baseEnv, now + 301_000)).toBeNull();
    expect(verifySaspayWebhook(Buffer.from(`${body} `), valid.headers, baseEnv, now)).toBeNull();
    expect(verifySaspayWebhook(valid.body, { ...valid.headers, "x-webhook-signature": [valid.headers["x-webhook-signature"], valid.headers["x-webhook-signature"]] }, baseEnv, now)).toBeNull();
  });

  it("rejects a header/body event mismatch, invalid JSON and non-transaction events", () => {
    const mismatch = signedWebhook(body, "transaction.failed");
    expect(verifySaspayWebhook(mismatch.body, mismatch.headers, baseEnv, now)).toBeNull();
    const invalidJson = signedWebhook("not json");
    expect(verifySaspayWebhook(invalidJson.body, invalidJson.headers, baseEnv, now)).toBeNull();
    const otherEvent = signedWebhook(JSON.stringify({ event: "webhook.test", data: {} }), "webhook.test");
    expect(verifySaspayWebhook(otherEvent.body, otherEvent.headers, baseEnv, now)?.providerTransactionId).toBeNull();
    const cancelled = signedWebhook(JSON.stringify({ event: "transaction.cancelled", data: { id: txId } }), "transaction.cancelled");
    expect(verifySaspayWebhook(cancelled.body, cancelled.headers, baseEnv, now)?.providerTransactionId).toBeNull();
  });

  it("checks the provider payment via the official verification endpoint", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      id: txId,
      status: "SUCCESS",
      currency: "USD",
      requested_amount: "9.00",
      description: `TrafficFlow standard ${reference}`,
      transaction_type: "PAIEMENT",
      flow_direction: "INBOUND",
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    await expect(verifySaspayPayment(txId, baseEnv, fetchMock)).resolves.toMatchObject({ id: txId, status: "SUCCESS" });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`https://sandbox-api.saspay.me/api/v1/payments/${txId}/verify/`);
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({ Authorization: "Bearer sk_test_example" });
  });

  it("resolves only a verified inbound USD transaction with exact internal description and event state", () => {
    const event: SaspayWebhookEvent = { eventType: "transaction.success", eventId: `saspay:transaction.success:${txId}`, providerTransactionId: txId };
    const verified = {
      id: txId,
      status: "SUCCESS",
      currency: "USD",
      requestedAmount: "9.00",
      description: `TrafficFlow standard ${reference}`,
      transactionType: "PAIEMENT",
      flowDirection: "INBOUND",
    };
    expect(resolveSaspayPaymentResult(event, verified)).toMatchObject({
      reference,
      providerTransactionId: txId,
      amountUsd: 9,
      success: true,
    });
    expect(resolveSaspayPaymentResult(event, { ...verified, description: "Autre paiement" })).toBeNull();
    expect(() => resolveSaspayPaymentResult(event, { ...verified, status: "FAILED" })).toThrow("SASPAY_EVENT_STATUS_MISMATCH");
    expect(() => resolveSaspayPaymentResult(event, { ...verified, currency: "XOF" })).toThrow("SASPAY_UNSUPPORTED_PAYMENT_CURRENCY");
    expect(() => resolveSaspayPaymentResult(event, { ...verified, flowDirection: "OUTBOUND" })).toThrow("SASPAY_NOT_AN_INBOUND_PAYMENT");
  });
});
