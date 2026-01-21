import type { ContractVerification } from "../services/openaiClient";

export interface Flag {
  severity: "low" | "medium" | "high";
  category: "commercial" | "sla" | "security" | "general";
  title: string;
  recommendation: string;
}

// Simple deterministic rules. No AI needed.
export function generateFlags(verification: ContractVerification): Flag[] {
  const flags: Flag[] = [];
  const v = verification.verified;

  // Commercial: long termination notice
  const notice = v.terminationNotice?.value;
  if (typeof notice === "string" && /\b(4[5-9]|[6-9]\d|\d{3,})\b\s*(day|days)/i.test(notice)) {
    flags.push({
      severity: "medium",
      category: "commercial",
      title: "Long termination notice period",
      recommendation: "Review termination notice period and confirm it fits your exit strategy.",
    });
  }

  // General: missing sections
  const missing = v.missingSections?.value || [];
  if (Array.isArray(missing) && missing.length > 0) {
    flags.push({
      severity: "high",
      category: "general",
      title: "Missing important sections",
      recommendation: `Review missing sections: ${missing.join(", ")}.`,
    });
  }

  // Security: no obligations detected
  const sec = v.securityObligations?.value || [];
  if (Array.isArray(sec) && sec.length === 0) {
    flags.push({
      severity: "high",
      category: "security",
      title: "No security obligations detected",
      recommendation: "Check for security, incident notification, encryption, and audit clauses.",
    });
  }

  // SLA: response times missing
  if (!v.slaResponseTimes?.value) {
    flags.push({
      severity: "low",
      category: "sla",
      title: "SLA response times not found",
      recommendation: "Confirm SLA section includes response/resolution times or severity matrix.",
    });
  }

  return flags;
}
