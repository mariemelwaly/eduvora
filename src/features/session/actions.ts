"use server";

import { hasLocale } from "next-intl";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { routing } from "@/i18n/routing";
import { deleteWorkspace } from "@/lib/store/workspaceStore";
import { DEMO_COOKIE, DEMO_COOKIE_VALUE, DEMO_MAX_AGE_SECONDS, WORKSPACE_COOKIE, WORKSPACE_ID_PATTERN } from "./constants";

function safeLocale(value: unknown) {
  return typeof value === "string" && hasLocale(routing.locales, value) ? value : routing.defaultLocale;
}

/** Starts a temporary demo session. This is NOT a sign-in: no account, no identity. */
export async function enterDemo(formData: FormData) {
  const locale = safeLocale(formData.get("locale"));
  const jar = await cookies();
  const options = {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DEMO_MAX_AGE_SECONDS,
  } as const;
  jar.set(DEMO_COOKIE, DEMO_COOKIE_VALUE, options);
  // Keep an existing workspace (re-entering the demo); otherwise start a fresh, empty one.
  const existing = jar.get(WORKSPACE_COOKIE)?.value;
  jar.set(WORKSPACE_COOKIE, existing && WORKSPACE_ID_PATTERN.test(existing) ? existing : crypto.randomUUID(), options);
  redirect(`/${locale}/space`);
}

/** Ends the demo session, deletes its workspace and returns to the public landing page. */
export async function leaveDemo(formData: FormData) {
  const locale = safeLocale(formData.get("locale"));
  const jar = await cookies();
  const ws = jar.get(WORKSPACE_COOKIE)?.value;
  jar.delete(DEMO_COOKIE);
  jar.delete(WORKSPACE_COOKIE);
  // Leaving the demo erases what was uploaded in it.
  if (ws && WORKSPACE_ID_PATTERN.test(ws)) await deleteWorkspace(ws);
  redirect(`/${locale}`);
}
