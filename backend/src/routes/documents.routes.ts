import { Router } from "express";
import { uploadPdf } from "../middleware/upload";
import { getDocument, listAllDocuments, uploadDocument } from "../controllers/documents.controller";

export const documentsRouter = Router();

documentsRouter.get("/", listAllDocuments);
documentsRouter.post("/", uploadPdf, uploadDocument);
documentsRouter.get("/:id", getDocument);
