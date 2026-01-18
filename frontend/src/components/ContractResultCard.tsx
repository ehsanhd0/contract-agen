import type { ApiResponse } from "../App";

interface Props {
  data: ApiResponse | null;
}

// Small helper: find a snippet around a keyword in the contract text
function findEvidence(text: string, keywords: string[]): string | null {
  const lower = text.toLowerCase();

  for (const kw of keywords) {
    const idx = lower.indexOf(kw.toLowerCase());
    if (idx !== -1) {
      const start = Math.max(0, idx - 120);
      const end = Math.min(text.length, idx + 180);

      let snippet = text.slice(start, end).trim();

      // simple clean-up
      snippet = snippet.replace(/\s+/g, " ");

      return snippet + (end < text.length ? " ..." : "");
    }
  }

  return null;
}

export function ContractResultCard({ data }: Props) {
  if (!data) return null;

  const { customerName, extraction, contractText } = data;

  const renewalEvidence = findEvidence(contractText, ["renewal", "term and renewal"]);
  const terminationEvidence = findEvidence(contractText, ["termination", "terminate"]);
  const billingEvidence = findEvidence(contractText, ["billing", "payment", "invoiced", "invoice"]);
  const slaEvidence = findEvidence(contractText, ["sla", "service level", "uptime", "response time"]);
  const securityEvidence = findEvidence(contractText, ["security", "iso27001", "breach", "penetration"]);

  return (
    <div
      style={{
        marginTop: 24,
        padding: 16,
        borderRadius: 8,
        border: "1px solid #ddd",
        background: "#fafafa",
        color: "#222",
      }}
    >
      <h2>Analysis Result</h2>

      {/* 2-column layout: Evidence (left), Extracted fields (right) */}
      <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1.3fr", gap: 24, marginTop: 12 }}>
        {/* Evidence panel */}
        <div>
          <h3>Evidence</h3>
          <p style={{ fontSize: 13, color: "#666" }}>
            These snippets show where the agent found each field in the contract text.
          </p>

          <div style={{ marginTop: 8, fontSize: 14 }}>
            <p>
              <strong>Renewal date evidence</strong>
              <br />
              <span style={{ fontStyle: "italic" }}>
                {renewalEvidence || "No specific renewal sentence found."}
              </span>
            </p>

            <p>
              <strong>Termination notice evidence</strong>
              <br />
              <span style={{ fontStyle: "italic" }}>
                {terminationEvidence || "No clear termination sentence found."}
              </span>
            </p>

            <p>
              <strong>Billing terms evidence</strong>
              <br />
              <span style={{ fontStyle: "italic" }}>
                {billingEvidence || "No clear billing/payment sentence found."}
              </span>
            </p>

            <p>
              <strong>SLA evidence</strong>
              <br />
              <span style={{ fontStyle: "italic" }}>
                {slaEvidence || "No explicit SLA wording found."}
              </span>
            </p>

            <p>
              <strong>Security obligations evidence</strong>
              <br />
              <span style={{ fontStyle: "italic" }}>
                {securityEvidence || "No explicit security obligations wording found."}
              </span>
            </p>
          </div>
        </div>

        {/* Extracted fields panel */}
        <div>
          <h3>Extracted fields</h3>
          <p>
            <strong>Customer:</strong> {customerName || "Unknown"}
          </p>
          <p>
            <strong>Renewal date:</strong> {extraction.renewalDate || "Not found"}
          </p>
          <p>
            <strong>Termination notice:</strong>{" "}
            {extraction.terminationNotice || "Not found"}
          </p>
          <p>
            <strong>Billing terms:</strong> {extraction.billingTerms || "Not found"}
          </p>
          <p>
            <strong>SLA response times:</strong>{" "}
            {extraction.slaResponseTimes || "Not found"}
          </p>

          <div style={{ marginTop: 8 }}>
            <strong>Security obligations:</strong>
            <ul>
              {extraction.securityObligations && extraction.securityObligations.length > 0 ? (
                extraction.securityObligations.map((s, i) => <li key={i}>{s}</li>)
              ) : (
                <li>None detected</li>
              )}
            </ul>
          </div>

          <div style={{ marginTop: 8 }}>
            <strong>Missing sections:</strong>
            <ul>
              {extraction.missingSections && extraction.missingSections.length > 0 ? (
                extraction.missingSections.map((s, i) => <li key={i}>{s}</li>)
              ) : (
                <li>None</li>
              )}
            </ul>
          </div>

          <div style={{ marginTop: 8 }}>
            <strong>Summary:</strong>
            <p>{extraction.rawSummary}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
