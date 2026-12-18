import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readSession, SESSION_COOKIE } from "./auth";
import { getAccount } from "./store";

async function current() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return readSession(token, process.env.SESSION_SECRET);
}

export async function currentUserId() {
  return (await current())?.userId ?? null;
}

/** The signed-in account, or a redirect to the login page. */
export async function requireUser() {
  const s = await current();
  const account = s ? await getAccount(s.userId) : null;
  if (!account || (account.sessionsAfter && s!.issued < account.sessionsAfter)) redirect("/login");
  return account;
}
