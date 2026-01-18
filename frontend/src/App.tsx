import { useState } from "react";
import { ContractUpload } from "./components/ContractUpload";
import { ContractResultCard } from "./components/ContractResultCard";

export interface ExtractionResult {
  renewalDate: string | null;
  terminationNotice: string | null;
  billingTerms: string | null;
  slaResponseTimes: string | null;
  securityObligations: string[];
  missingSections: string[];
  rawSummary: string;
}

export interface ApiResponse {
  customerName: string | null;
  extraction: ExtractionResult;
  contractText: string; 
}

function App() {
  const [result, setResult] = useState<ApiResponse | null>(null);

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 24, fontFamily: "system-ui, sans-serif" }}>
      <header style={{ marginBottom: 24 }}>
        <h1>Contract Intelligence Agent</h1>
        <p style={{ color: "#555" }}>
          Upload a contract PDF and let the agent extract renewal, billing, SLA and security details.
        </p>
      </header>

      <ContractUpload onResult={setResult} />

      <ContractResultCard data={result} />
    </div>
  );
}

export default App;
