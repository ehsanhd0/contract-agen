
import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { extractTextFromPdf } from "../services/pdfService";
import { extractContractFields } from "../services/openaiClient";

const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, `${unique}-${file.originalname}`);
  }
});

const upload = multer({ storage });

export const contractsRouter = Router();

contractsRouter.post(
  "/upload-and-analyze",
  upload.single("file"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const customerName = (req.body.customerName as string) || null;

      // 1) PDF -> text (no AI)
      const text = await extractTextFromPdf(req.file.path);

      // 2) text -> AI -> structured JSON
      const extraction = await extractContractFields(text);

      // (No DB yet; just return the result)
      res.json({
        customerName,
        extraction,
        contractText: text  
      });
    } catch (err: any) {
      console.error(err);
      res.status(500).json({ error: err.message || "Failed to analyze contract" });
    }
  }
);
