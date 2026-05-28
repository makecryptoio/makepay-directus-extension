import { createHmac, timingSafeEqual } from 'node:crypto';

export type Env = Record<string, string | undefined>;
export type JsonObject = Record<string, unknown>;

export function buildPaymentLinkBody(payload: JsonObject) {
  return {
    status: String(payload.status ?? 'active'),
    sendPaymentRequestEmail: payload.sendPaymentRequestEmail ?? false,
    payload,
  };
}

export function buildInvoicePaymentLinkBody(options: JsonObject) {
  return {
    status: String(options.status ?? 'active'),
    sendPaymentRequestEmail: options.sendPaymentRequestEmail ?? false,
  };
}

export async function createPaymentLink(env: Env, payload: JsonObject) {
  return makePayRequest(env, 'POST', '/api/partner/v1/makepay/payment-links', buildPaymentLinkBody(payload));
}

export async function getPaymentLink(env: Env, uid: string) {
  return makePayRequest(env, 'GET', `/api/partner/v1/makepay/payment-links/${encodeURIComponent(uid)}`);
}

export async function createCustomer(env: Env, customer: JsonObject) {
  return makePayRequest(env, 'POST', '/api/partner/v1/makepay/customers', customer);
}

export async function createBookkeepingInvoice(env: Env, invoice: JsonObject) {
  return makePayRequest(env, 'POST', '/api/partner/v1/makepay/bookkeeping/invoices', invoice);
}

export async function createInvoicePaymentLink(env: Env, invoiceId: string, options: JsonObject) {
  return makePayRequest(
    env,
    'POST',
    `/api/partner/v1/makepay/bookkeeping/invoices/${encodeURIComponent(invoiceId)}/payment-link`,
    buildInvoicePaymentLinkBody(options),
  );
}

export async function makePayRequest(env: Env, method: string, path: string, body?: JsonObject) {
  const baseUrl = (env.MAKEPAY_BASE_URL || 'https://www.makecrypto.io').replace(/\/+$/, '');
  if (!env.MAKEPAY_KEY_ID || !env.MAKEPAY_KEY_SECRET) {
    throw new Error('MAKEPAY_KEY_ID and MAKEPAY_KEY_SECRET are required.');
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'X-MakeCrypto-Key-Id': env.MAKEPAY_KEY_ID,
      'X-MakeCrypto-Key-Secret': env.MAKEPAY_KEY_SECRET,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new Error(`MakePay returned HTTP ${response.status}: ${JSON.stringify(payload)}`);
  }

  return payload;
}

export function parseWebhookEvent(rawBody: string, signatureHeader: string | undefined, secret: string) {
  if (!verifyWebhookSignature(rawBody, signatureHeader, secret)) {
    throw new Error('Invalid MakePay signature.');
  }

  return JSON.parse(rawBody);
}

export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300,
) {
  if (!rawBody || !signatureHeader || !secret) {
    return false;
  }

  const parts = parseSignatureHeader(signatureHeader);
  const timestamp = Number(parts.t);
  const signature = parts.v1?.toLowerCase() ?? '';
  if (!Number.isFinite(timestamp) || timestamp <= 0 || !/^[0-9a-f]+$/i.test(signature)) {
    return false;
  }

  if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
    return false;
  }

  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  const signatureBuffer = Buffer.from(signature, 'hex');

  return expectedBuffer.length === signatureBuffer.length && timingSafeEqual(expectedBuffer, signatureBuffer);
}

export function parseSignatureHeader(signatureHeader: string) {
  return Object.fromEntries(
    signatureHeader
      .split(',')
      .map((part) => part.trim().split('=', 2))
      .filter((part): part is [string, string] => part.length === 2 && part[0].length > 0),
  );
}
