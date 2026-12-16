"use client";

import { SpaceError } from "@/components/space/SpaceError";

/** Error boundary for the space (e.g. the backend isn't running). `retry` re-fetches the page. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <SpaceError error={error} retry={retry} />;
}
