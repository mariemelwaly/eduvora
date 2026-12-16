import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { ClientMessages } from "@/i18n/ClientMessages";

/** Chrome for public pages. The personal space has its own, calmer layout. */
export default function MarketingLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <ClientMessages namespaces={["common", "landing"]}>
      <Navbar />
      <main id="main">{children}</main>
      <Footer />
    </ClientMessages>
  );
}
