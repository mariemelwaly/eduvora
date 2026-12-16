// Checks that Supabase is set up: the key works, the tables exist, the bucket exists.
// Run: npm run check:supabase
import { supabase } from "../src/lib/supabase";
import { env } from "../src/config/env";

async function main() {
  let ok = true;

  for (const table of ["documents", "chapters", "concepts"]) {
    const { error } = await supabase.from(table).select("id").limit(1);
    console.log(error ? `✗ table ${table}: ${error.message}` : `✓ table ${table}`);
    if (error) ok = false;
  }

  const { error: v2Error } = await supabase.from("concepts").select("type, from_page, to_page, lesson").limit(1);
  console.log(
    v2Error
      ? `✗ lessons v2 columns: ${v2Error.message}\n  → run supabase/migrations/002_lessons_v2.sql`
      : "✓ lessons v2 columns",
  );
  if (v2Error) ok = false;

  const { error } = await supabase.storage.getBucket(env.SUPABASE_BUCKET);
  console.log(error ? `✗ bucket ${env.SUPABASE_BUCKET}: ${error.message}` : `✓ bucket ${env.SUPABASE_BUCKET}`);
  if (error) ok = false;

  console.log(ok ? "\nSupabase is ready!" : "\nSomething is missing. Did you run supabase/schema.sql?");
  if (!ok) process.exitCode = 1;
}

main().catch((err) => {
  console.error("Supabase check failed:", err?.message ?? err);
  process.exitCode = 1;
});
