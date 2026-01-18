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
`;

  const userPrompt = `
Contract text:
-------------
${pdfText}
-------------
Please extract the fields as described.
Return ONLY JSON.
`;

 const url = `${config.azureOpenAiEndpoint}/openai/deployments/${config.azureOpenAiDeployment}/chat/completions?api-version=2024-12-01-preview`;


  const res = await fetch(url, {
    method: "POST",
    headers: {
      "api-key": config.azureOpenAiApiKey,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      temperature: 1
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Azure OpenAI error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("No content returned from Azure OpenAI");
  }

  // Model returns JSON as string
  return JSON.parse(content) as ContractExtraction;
}
