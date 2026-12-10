import { notFound } from "next/navigation";

/** Any unknown localized path (e.g. /fr/xyz) renders the localized not-found page. */
export default function CatchAll() {
  notFound();
}
