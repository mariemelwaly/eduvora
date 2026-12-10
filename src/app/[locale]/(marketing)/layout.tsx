import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";

/** Chrome for public pages. The future app (dashboard, lessons) gets its own calmer layout. */
export default function MarketingLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <>
      <Navbar />
      <main id="main">{children}</main>
      <Footer />
    </>
  );
}
