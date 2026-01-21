import { config } from "../config/env";

export interface ContractExtraction {
  renewalDate: string | null;
  terminationNotice: string | null;
  billingTerms: string | null;
  slaResponseTimes: string | null;
  securityObligations: string[];
  missingSections: string[];
  rawSummary: string;
}

export interface VerifiedField<T> {
  value: T;
  confidence: number; // 0..1
  evidence: string; // short snippet
}

export interface ContractVerification {
  verified: {
    renewalDate: VerifiedField<string | null>;
    terminationNotice: VerifiedField<string | null>;
    billingTerms: VerifiedField<string | null>;
    slaResponseTimes: VerifiedField<string | null>;
    securityObligations: VerifiedField<string[]>;
    missingSections: VerifiedField<string[]>;
    rawSummary: VerifiedField<string>;
  };
  warnings: string[];
}

function stripJsonFences(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function extractJsonObject(text: string): string {
  const cleaned = stripJsonFences(text);
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error(
      `No valid JSON object found in model output. Output was:\n${text}`
    );
  }

  return cleaned.slice(start, end + 1);
}

async function callChat(messages: Array<{ role: string; content: string }>) {
  const endpoint = config.azureOpenAiEndpoint.replace(/\/$/, "");
  const url = `${endpoint}/openai/deployments/${config.azureOpenAiDeployment}/chat/completions?api-version=${encodeURIComponent(
    config.azureOpenAiApiVersion
  )}`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "api-key": config.azureOpenAiApiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messages,
      temperature: 0,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Azure OpenAI error ${res.status}: ${errText}`);
  }

  return res.json();
}

export async function extractContractFields(pdfText: string): Promise<ContractExtraction> {
  const systemPrompt = `
You are a contract analysis assistant for a SaaS security company.
Extract key commercial and security details from contracts.

Return JSON exactly in this shape:

{
  "renewalDate": "ISO date or null",
  "terminationNotice": "string or null",
  "billingTerms": "string or null",
  "slaResponseTimes": "string or null",
  "securityObligations": ["..."],
  "missingSections": ["..."],
  "rawSummary": "short natural language summary"
}

Rules:
- Return ONLY JSON
- Do NOT wrap in markdown code fences (no \`\`\`)
- Do NOT add any extra keys
- If unknown, use null (or [] for arrays)
`.trim();

  const userPrompt = `
Contract text:
-------------
${pdfText}
-------------
Please extract the fields as described.
Return ONLY JSON.
`.trim();

  const data: any = await callChat([
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ]);
  const content: string | undefined = data.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error("No content returned from Azure OpenAI");
  }

  const jsonText = extractJsonObject(content);
  return JSON.parse(jsonText) as ContractExtraction;
}

/**
 * Second-pass "verifier agent".
 * It checks extracted fields against the contract text and returns:
 * - confidence per field
 * - evidence snippet per field
 * - warnings for human review
 */
export async function verifyContractFields(
  pdfText: string,
  extraction: ContractExtraction
): Promise<ContractVerification> {
  const systemPrompt = `
You are a verifier agent. You verify extracted contract fields against the contract text.

Return ONLY JSON in this shape:

{
  "verified": {
    "renewalDate": {"value": "ISO date or null", "confidence": 0.0, "evidence": "short quote"},
    "terminationNotice": {"value": "string or null", "confidence": 0.0, "evidence": "short quote"},
    "billingTerms": {"value": "string or null", "confidence": 0.0, "evidence": "short quote"},
    "slaResponseTimes": {"value": "string or null", "confidence": 0.0, "evidence": "short quote"},
    "securityObligations": {"value": ["..."], "confidence": 0.0, "evidence": "short quote"},
    "missingSections": {"value": ["..."], "confidence": 0.0, "evidence": "short quote"},
    "rawSummary": {"value": "string", "confidence": 0.0, "evidence": "short quote"}
  },
  "warnings": ["..."]
}

Rules:
- Evidence must be a short snippet copied from the contract text.
- If evidence is weak/unclear or you are unsure, lower confidence and add a warning.
- Do not add extra keys.
- Do NOT wrap in markdown fences.
`.trim();

  const userPrompt = `
CONTRACT TEXT:
-------------
${pdfText}
-------------

EXTRACTED JSON:
${JSON.stringify(extraction, null, 2)}

Verify each field and return ONLY JSON.
`.trim();

  const data: any = await callChat([
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ]);
  const content: string | undefined = data.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error("No content returned from Azure OpenAI (verifier)");
  }

  const jsonText = extractJsonObject(content);
  return JSON.parse(jsonText) as ContractVerification;
}
