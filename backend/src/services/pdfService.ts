import fs from "fs";

// v2 API of pdf-parse
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { PDFParse } = require("pdf-parse");

export async function extractTextFromPdf(filePath: string): Promise<string> {
  const buffer = fs.readFileSync(filePath);

  // Create a parser instance with the PDF data
  const parser = new PDFParse({ data: buffer });
  // If this throws an error, try { buffer } instead of { data }

  const result = await parser.getText();

  return result.text;
}
