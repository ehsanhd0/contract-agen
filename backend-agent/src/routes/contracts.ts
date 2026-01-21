import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { extractTextFromPdf } from "../services/pdfService";
import { extractContractFields } from "../services/openaiClient";

const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, `${unique}-${file.originalname}`);
  }
});

// Optional: restrict uploads to PDF only + size limit
const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === "application/pdf" ||
      path.extname(file.originalname).toLowerCase() === ".pdf";

    if (!isPdf) return cb(new Error("Only PDF files are allowed"));
    cb(null, true);
  }
});

export const contractsRouter = Router();

contractsRouter.post("/upload-and-analyze", upload.single("file"), async (req, res) => {
  let uploadedFilePath: string | null = null;

  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    uploadedFilePath = req.file.path;

    const customerName = (req.body.customerName as string) || null;

    // 1) PDF -> text (no AI)
    const text = await extractTextFromPdf(uploadedFilePath);

    if (!text || text.trim().length < 20) {
      return res.status(422).json({
        error: "Could not extract enough text from the PDF (is it scanned or empty?)"
      });
    }

    // 2) text -> AI -> structured JSON
    // If your model sometimes outputs ```json ... ```, fix that inside extractContractFields.
    const extraction = await extractContractFields(text);

    return res.json({
      customerName,
      extraction,
      // Optional: returning full contract text can be huge; keep it for now if you want debugging.
      contractText: text
    });
  } catch (err: any) {
    console.error(err);

    // Better error mapping
    const message = err?.message || "Failed to analyze contract";

    // Multer-specific errors or our fileFilter error
    if (
      message.includes("Only PDF files are allowed") ||
      message.includes("File too large")
    ) {
      return res.status(400).json({ error: message });
    }

    return res.status(500).json({ error: message });
  } finally {
    // Optional: delete uploaded file after processing to avoid filling disk
    // Comment out if you want to keep uploads for debugging.
    if (uploadedFilePath) {
      fs.promises.unlink(uploadedFilePath).catch(() => {});
    }
  }
});
