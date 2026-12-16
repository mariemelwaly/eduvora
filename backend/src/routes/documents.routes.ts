import { Router } from "express";
import { uploadPdf } from "../middleware/upload";
import { getDocument, uploadDocument } from "../controllers/documents.controller";

export const documentsRouter = Router();

documentsRouter.post("/", uploadPdf, uploadDocument);
documentsRouter.get("/:id", getDocument);
