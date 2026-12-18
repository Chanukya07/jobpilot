// Works in both the Edge middleware and Node runtimes (Web Crypto only).
export const SESSION_COOKIE = "jp_session";

async function hmac(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function makeSessionToken(password: string) {
  const issued = Date.now().toString();
  return `${issued}.${await hmac(password, `jobpilot:${issued}`)}`;
}

const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 30;

export async function verifySessionToken(token: string | undefined, password: string | undefined) {
  if (!token || !password) return false;
  const [issued, sig] = token.split(".");
  if (!issued || !sig) return false;
  const age = Date.now() - Number(issued);
  if (!Number.isFinite(age) || age < 0 || age > MAX_AGE_MS) return false;
  const expected = await hmac(password, `jobpilot:${issued}`);
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

export async function safeEqual(a: string, b: string) {
  const [ha, hb] = await Promise.all([hmac("cmp", a), hmac("cmp", b)]);
  return ha === hb;
}
