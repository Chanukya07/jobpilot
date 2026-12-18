import "server-only";
import { checkPassword, hashPassword, newId, sha256 } from "./auth";
import { defaultProfile } from "./defaults";
import {
  accountPath,
  deleteUserData,
  emailPath,
  getAccount,
  readJson,
  removeJson,
  saveAccount,
  saveProfile,
  writeJson,
} from "./store";
import type { Account } from "./types";

const normEmail = (e: string) => e.trim().toLowerCase();
const emailKey = (e: string) => sha256(`jobpilot-email:${normEmail(e)}`);

export async function createAccount(input: { name: string; email: string; password: string }) {
  const email = normEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
  if (input.password.length < 8) throw new Error("Use a password of at least 8 characters.");
  if (input.password.length > 200) throw new Error("Use a password of 200 characters or fewer.");
  const key = await emailKey(email);
  const existing = await readJson<{ id: string } | null>(emailPath(key), null);
  if (existing && (await getAccount(existing.id))) throw new Error("An account with that email already exists. Log in instead.");
  const { salt, hash } = await hashPassword(input.password);
  const account: Account = {
    id: newId(),
    email,
    name: input.name.trim().slice(0, 80),
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };
  await saveAccount(account);
  await writeJson(emailPath(key), { id: account.id });
  const profile = defaultProfile();
  profile.contact.name = account.name;
  profile.contact.email = email;
  await saveProfile(account.id, profile);
  return account;
}

const MAX_FAILS = 8;
const LOCK_MS = 15 * 60 * 1000;

export async function verifyLogin(emailInput: string, password: string) {
  if (password.length > 200) throw new Error("That email and password don't match an account.");
  const bad = new Error("That email and password don't match an account.");
  const ref = await readJson<{ id: string } | null>(emailPath(await emailKey(emailInput)), null);
  const account = ref ? await getAccount(ref.id) : null;
  if (!account) {
    await hashPassword(password); // keep timing similar
    throw bad;
  }
  if (account.lockedUntil && new Date(account.lockedUntil).getTime() > Date.now())
    throw new Error("Too many wrong tries. Try again in 15 minutes.");
  if (!(await checkPassword(password, account.salt, account.hash))) {
    account.failedLogins = (account.failedLogins ?? 0) + 1;
    if (account.failedLogins >= MAX_FAILS) {
      account.lockedUntil = new Date(Date.now() + LOCK_MS).toISOString();
      account.failedLogins = 0;
    }
    await saveAccount(account);
    throw bad;
  }
  if (account.failedLogins || account.lockedUntil) {
    account.failedLogins = 0;
    account.lockedUntil = undefined;
    await saveAccount(account);
  }
  return account;
}

export async function changePassword(account: Account, current: string, next: string) {
  if (!(await checkPassword(current, account.salt, account.hash))) throw new Error("Your current password is not right.");
  if (next.length < 8) throw new Error("Use a password of at least 8 characters.");
  if (next.length > 200) throw new Error("Use a password of 200 characters or fewer.");
  const { salt, hash } = await hashPassword(next);
  // log out every other device: sessions made before this moment stop working
  await saveAccount({ ...account, salt, hash, sessionsAfter: Date.now() });
}

export async function deleteAccount(account: Account) {
  await deleteUserData(account.id);
  await removeJson([emailPath(await emailKey(account.email)), accountPath(account.id)]);
}
