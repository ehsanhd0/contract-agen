import { useState } from "react";
import type { ApiResponse } from "../App";

interface Props {
  onResult: (data: ApiResponse | null) => void;
}

export function ContractUpload({ onResult }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Please choose a PDF file.");
      return;
    }

    setLoading(true);
    setError(null);
    onResult(null);

    const formData = new FormData();
    formData.append("file", file);
    if (customerName.trim()) {
      formData.append("customerName", customerName.trim());
    }

    try {
      const res = await fetch("http://localhost:4000/contracts/upload-and-analyze", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || "Request failed");
      }

      const data = (await res.json()) as ApiResponse;
      onResult(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        border: "1px solid #ddd",
        padding: 16,
        borderRadius: 8,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div>
        <label style={{ display: "block", marginBottom: 4 }}>Customer name (optional)</label>
        <input
          type="text"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder="Example Company"
          style={{ width: "100%", padding: 8 }}
        />
      </div>

      <div>
        <label style={{ display: "block", marginBottom: 4 }}>Contract PDF</label>
        <input
          type="file"
          accept="application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </div>

      <button
        type="submit"
        disabled={loading || !file}
        style={{
          alignSelf: "flex-start",
          padding: "8px 16px",
          borderRadius: 4,
          border: "none",
          backgroundColor: loading || !file ? "#999" : "#007bff",
          color: "#fff",
          cursor: loading || !file ? "not-allowed" : "pointer",
        }}
      >
        {loading ? "Analyzing..." : "Upload & Analyze"}
      </button>

      {error && <p style={{ color: "red", marginTop: 8 }}>{error}</p>}
    </form>
  );
}
