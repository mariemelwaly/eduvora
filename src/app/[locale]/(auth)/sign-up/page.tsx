import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthForm } from "@/components/auth/AuthForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.signUp");
  const space = await getTranslations("space.meta");
  return { title: space("title", { page: t("meta") }) };
}

export default function SignUpPage() {
  return <AuthForm mode="signUp" />;
}
