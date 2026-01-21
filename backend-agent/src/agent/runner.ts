import fs from "fs";
import { extractTextFromPdf } from "../services/pdfService";
import {
  extractContractFields,
  verifyContractFields,
} from "../services/openaiClient";
import { generateFlags } from "./flags";
import { getJob, pushProgress, updateJob } from "./jobStore";
import { makeDecision } from "./decision";

export async function runContractAgent(jobId: string) {
  const job = getJob(jobId);
  if (!job) return;

  updateJob(jobId, { status: "running", currentStep: "ingest" });
  pushProgress(jobId, { step: "ingest", status: "running" });

  try {
    // 1) ingest: PDF -> text
    const text = await extractTextFromPdf(job.input.filePath);
    if (!text || text.trim().length < 20) {
      throw new Error(
        "Could not extract enough text from the PDF (is it scanned or empty?)"
      );
    }
    updateJob(jobId, { text });
    pushProgress(jobId, {
      step: "ingest",
      status: "ok",
      message: `Extracted ${text.length} characters`,
    });

    // 2) extract
    updateJob(jobId, { currentStep: "extract" });
    pushProgress(jobId, { step: "extract", status: "running" });
    const extraction = await extractContractFields(text);
    updateJob(jobId, { extraction });
    pushProgress(jobId, { step: "extract", status: "ok" });

    // 3) verify (verifier agent)
    updateJob(jobId, { currentStep: "verify" });
    pushProgress(jobId, { step: "verify", status: "running" });
    const verification = await verifyContractFields(text, extraction);
    const warnings = verification?.warnings || [];
    updateJob(jobId, { verification, warnings });
    pushProgress(jobId, {
      step: "verify",
      status: warnings.length ? "warn" : "ok",
      message: warnings.length
        ? `${warnings.length} warning(s) to review`
        : "Verified",
    });

    // 4) flags (deterministic rules)
    updateJob(jobId, { currentStep: "flags" });
    pushProgress(jobId, { step: "flags", status: "running" });
    const flags = generateFlags(verification);
    updateJob(jobId, { flags });
    pushProgress(jobId, {
      step: "flags",
      status: "ok",
      message: `${flags.length} flag(s)`,
    });

    // 5) decide (deterministic playbook)
    updateJob(jobId, { currentStep: "decide" });
    pushProgress(jobId, { step: "decide", status: "running" });

    const jobNow = getJob(jobId);
    const decision = makeDecision(jobNow || {});
    updateJob(jobId, { decision });

    pushProgress(jobId, {
      step: "decide",
      status: "ok",
      message: decision.decision,
    });

    // final status based on decision
    updateJob(jobId, {
      status: decision.decision === "APPROVE" ? "done" : "needs_review",
    });
  } catch (err: any) {
    console.error(err);
    updateJob(jobId, { status: "failed", error: err?.message || "Agent failed" });
    pushProgress(jobId, {
      step: getJob(jobId)?.currentStep || "extract",
      status: "error",
      message: err?.message,
    });
  } finally {
    // Cleanup uploaded file to avoid filling disk
    const fp = getJob(jobId)?.input.filePath;
    if (fp) {
      fs.promises.unlink(fp).catch(() => {});
    }
  }
}
