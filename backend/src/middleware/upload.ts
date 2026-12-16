import multer from "multer";
import { HttpError } from "./errorHandler";

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

// Keep the uploaded file in memory (as a Buffer) instead of saving it to disk.
// Accept only PDF files, up to 10 MB, in the form field named "file".
export const uploadPdf = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "application/pdf") cb(null, true);
    else cb(new HttpError(400, "not_pdf", "Only PDF files are allowed"));
  },
}).single("file");
