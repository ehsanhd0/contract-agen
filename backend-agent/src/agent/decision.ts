export type Decision =
  | "APPROVE"
  | "NEEDS_HUMAN_REVIEW"
  | "REQUEST_MORE_INFO"
  | "ESCALATE_SECURITY"
  | "ESCALATE_COMMERCIAL";

export function makeDecision(job: { verification?: any; flags?: any[] }) {
  const verified = job.verification?.verified;
  const warnings: string[] = job.verification?.warnings ?? [];
  const flags = job.flags ?? [];

  const missing: string[] = verified?.missingSections?.value ?? [];

  const conf = (key: string) => Number(verified?.[key]?.confidence ?? 1);

  const keyLowConfidence =
    conf("renewalDate") < 0.7 ||
    conf("terminationNotice") < 0.7 ||
    conf("billingTerms") < 0.7;

  const missingReferencedDocs =
    missing.some((x) => /exhibit|statement of work|sow/i.test(x)) ||
    warnings.some((w) => /exhibit|statement of work|sow/i.test(w));

  const highFlagsCount = flags.filter((f: any) => String(f.severity).toLowerCase() === "high").length;

  // readiness score 0..100
  let score = 100;
  score -= warnings.length * 10;
  score -= missing.length * 15;
  if (keyLowConfidence) score -= 20;
  score -= highFlagsCount * 15;
  score = Math.max(0, Math.min(100, score));

  let decision: Decision = "APPROVE";
  const reasons: string[] = [];
  const nextActions: Array<{ type: string; title: string; why: string }> = [];
  const escalateTo: string[] = [];

  if (missingReferencedDocs) {
    decision = "REQUEST_MORE_INFO";
    reasons.push("Referenced documents (Exhibit/SOW) are missing, limiting verification.");
    nextActions.push({
      type: "REQUEST_DOCUMENT",
      title: "Request missing referenced documents (Exhibit B, SOW)",
      why: "Some obligations are referenced but cannot be verified without attachments.",
    });
  }

  if (conf("renewalDate") < 0.8) {
    if (decision === "APPROVE") decision = "NEEDS_HUMAN_REVIEW";
    reasons.push("Renewal date cannot be computed confidently (Effective Date is missing/implicit).");
    nextActions.push({
      type: "REQUEST_INFO",
      title: "Confirm Effective Date",
      why: "Renewal is tied to the anniversary of the Effective Date.",
    });
  }

  const termination = String(verified?.terminationNotice?.value ?? "");
  if (/90\s*days/i.test(termination)) {
    if (decision === "APPROVE") decision = "ESCALATE_COMMERCIAL";
    reasons.push("Termination clause contains a stricter notice requirement for certain customer types (e.g., 90 days).");
    escalateTo.push("Commercial");
  }

  if (warnings.length > 0 && decision === "APPROVE") {
    decision = "NEEDS_HUMAN_REVIEW";
    reasons.push("Warnings present; reviewer confirmation recommended.");
  }

  if (reasons.length === 0) {
    reasons.push("All required fields verified with sufficient confidence.");
  }

  return {
    decision,
    reviewReadinessScore: score,
    reasons,
    nextActions,
    escalateTo: Array.from(new Set(escalateTo)),
  };
}
