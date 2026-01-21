import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { createJob, getJob } from "../agent/jobStore";
import { runContractAgent } from "../agent/runner";

const uploadDir = path.join(process.cwd(), "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  dest: uploadDir,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === "application/pdf" ||
      path.extname(file.originalname).toLowerCase() === ".pdf";
    if (!isPdf) return cb(new Error("Only PDF files are allowed"));
    cb(null, true);
  },
});

export const agentRouter = Router();

// Start an agent run. Returns a jobId immediately.
agentRouter.post("/run", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    const customerName = (req.body.customerName as string) || null;
    const job = createJob({ filePath: req.file.path, customerName });

    // Run in-process for MVP. For production: push to a queue.
    void runContractAgent(job.id);

    return res.json({ jobId: job.id });
  } catch (err: any) {
    const message = err?.message || "Failed to start agent";
    return res.status(500).json({ error: message });
  }
});

// Get current job state (polling endpoint)
agentRouter.get("/jobs/:id", (req, res) => {
  const job = getJob(req.params.id);
  if (!job) return res.status(404).json({ error: "Job not found" });
  return res.json(job);
});