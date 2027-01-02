// Session token helpers — HMAC-signed JSON, stored in HTTP-only cookie.

const COOKIE_NAME = 'like_session';
const TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function b64urlEncode(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(str) {
  if (typeof str !== 'string' || !str) return null;
  try {
    let normalized = str.replace(/-/g, '+').replace(/_/g, '/');
    while (normalized.length % 4) normalized += '=';
    const bin = atob(normalized);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function getKey(secret) {
  const enc = new TextEncoder().encode(secret);
  return crypto.subtle.importKey('raw', enc, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function sign(secret, payload) {
  const key = await getKey(secret);
  const body = b64urlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body)));
  return `${body}.${b64urlEncode(sig)}`;
}

export async function verify(secret, token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const sigBytes = b64urlDecode(sig);
  const bodyBytes = b64urlDecode(body);
  if (!sigBytes || !bodyBytes) return null;
  const key = await getKey(secret);
  const ok = await crypto.subtle.verify(
    'HMAC',
    key,
    sigBytes,
    new TextEncoder().encode(body),
  );
  if (!ok) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(bodyBytes));
    if (typeof payload.exp === 'number' && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function getCookie(request, name = COOKIE_NAME) {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) {
      try {
        return decodeURIComponent(v.join('='));
      } catch {
        return null;
      }
    }
  }
  return null;
}

export async function getSession(request, env) {
  if (!env.SESSION_SECRET) return null;
  return verify(env.SESSION_SECRET, getCookie(request));
}

function isSecureRequest(request) {
  const forwarded = request?.headers?.get?.('x-forwarded-proto');
  if (forwarded) return forwarded.split(',')[0].trim() === 'https';
  try {
    return new URL(request?.url || '').protocol === 'https:';
  } catch {
    return true;
  }
}

function sessionCookieAttrs(request, maxAge) {
  const attrs = ['HttpOnly', 'Path=/', 'SameSite=Lax', `Max-Age=${maxAge}`];
  if (isSecureRequest(request)) attrs.splice(1, 0, 'Secure');
  return attrs.join('; ');
}

export async function issueSessionCookie(env, request, payload = {}) {
  const now = Math.floor(Date.now() / 1000);
  const tok = await sign(env.SESSION_SECRET, { ...payload, iat: now, exp: now + TTL_SECONDS });
  return `${COOKIE_NAME}=${encodeURIComponent(tok)}; ${sessionCookieAttrs(request, TTL_SECONDS)}`;
}

export function clearCookieHeader(request) {
  return `${COOKIE_NAME}=; ${sessionCookieAttrs(request, 0)}`;
}

export function json(data, init = {}) {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...(init.headers || {}) },
  });
}

export function unauthorized() {
  return json({ error: 'unauthorized' }, { status: 401 });
}
