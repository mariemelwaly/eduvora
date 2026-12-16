"use server";

import { hasLocale } from "next-intl";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { routing } from "@/i18n/routing";
import { DEMO_COOKIE, DEMO_COOKIE_VALUE, DEMO_MAX_AGE_SECONDS } from "./constants";

function safeLocale(value: unknown) {
  return typeof value === "string" && hasLocale(routing.locales, value) ? value : routing.defaultLocale;
}

/** Starts a temporary demo session. This is NOT a sign-in: no account, no identity. */
export async function enterDemo(formData: FormData) {
  const locale = safeLocale(formData.get("locale"));
  (await cookies()).set(DEMO_COOKIE, DEMO_COOKIE_VALUE, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DEMO_MAX_AGE_SECONDS,
  });
  redirect(`/${locale}/space`);
}

/** Ends the demo session and returns to the public landing page. */
export async function leaveDemo(formData: FormData) {
  const locale = safeLocale(formData.get("locale"));
  (await cookies()).delete(DEMO_COOKIE);
  redirect(`/${locale}`);
}
