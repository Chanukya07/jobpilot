// Works in both the Edge middleware and Node runtimes (Web Crypto only).
export const SESSION_COOKIE = "jp_session";
const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 30;
export const SESSION_MAX_AGE_S = MAX_AGE_MS / 1000;

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) =>
  Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

async function hmac(secret: string, message: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
}

function sameString(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function makeSessionToken(userId: string, secret: string) {
  const issued = Date.now().toString();
  return `${userId}.${issued}.${await hmac(secret, `jobpilot:${userId}:${issued}`)}`;
}

/** Returns the user id, or null. */
export async function readSessionToken(token: string | undefined, secret: string | undefined) {
  return (await readSession(token, secret))?.userId ?? null;
}

export async function readSession(token: string | undefined, secret: string | undefined) {
  if (!token || !secret) return null;
  const [userId, issued, sig] = token.split(".");
  if (!userId || !issued || !sig || !/^[a-z0-9]+$/.test(userId)) return null;
  const age = Date.now() - Number(issued);
  if (!Number.isFinite(age) || age < 0 || age > MAX_AGE_MS) return null;
  return sameString(await hmac(secret, `jobpilot:${userId}:${issued}`), sig) ? { userId, issued: Number(issued) } : null;
}

export async function safeEqual(a: string, b: string) {
  const [ha, hb] = await Promise.all([hmac("cmp", a), hmac("cmp", b)]);
  return ha === hb;
}

export async function sha256(s: string) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}

const ITERATIONS = 210_000;

export async function hashPassword(password: string, saltHex?: string) {
  const salt = saltHex ?? hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: ITERATIONS },
    key,
    256,
  );
  return { salt, hash: hex(bits) };
}

export async function checkPassword(password: string, salt: string, hash: string) {
  const { hash: got } = await hashPassword(password, salt);
  return sameString(got, hash);
}

export function newId() {
  return hex(crypto.getRandomValues(new Uint8Array(12)).buffer);
}
