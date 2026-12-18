import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readSessionToken, SESSION_COOKIE } from "./auth";
import { getAccount } from "./store";

export async function currentUserId() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return readSessionToken(token, process.env.SESSION_SECRET);
}

/** The signed-in account, or a redirect to the login page. */
export async function requireUser() {
  const id = await currentUserId();
  const account = id ? await getAccount(id) : null;
  if (!account) redirect("/login");
  return account;
}
