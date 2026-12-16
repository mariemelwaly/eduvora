import { supabase } from "../lib/supabase";
import { env } from "../config/env";

// Upload the original PDF to Supabase Storage and return its path in the bucket.
export async function uploadPdfToStorage(documentId: string, file: Buffer): Promise<string> {
  const path = `${documentId}.pdf`;

  const { error } = await supabase.storage.from(env.SUPABASE_BUCKET).upload(path, file, {
    contentType: "application/pdf",
    upsert: false,
  });

  if (error) throw new Error(`Storage upload failed: ${error.message}`);
  return path;
}
