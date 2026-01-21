import express from "express";
import cors from "cors";
import { config } from "./config/env";
import { contractsRouter } from "./routes/contracts";
import { agentRouter } from "./routes/agent";
import { extractContractFields } from "./services/openaiClient";

const app = express();

app.use(cors({
  origin: ["http://localhost:5174"]
}));
app.use(express.json());

app.get("/healthz", (_req, res) => res.send("ok"));

app.use("/contracts", contractsRouter);
app.use("/agent", agentRouter);

app.get("/test-azure", async (_req, res) => {
  try {
    const extraction = await extractContractFields("Renewal date is January 1, 2026.");
    res.json(extraction);
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.listen(config.port, () => {
  console.log(`Backend running on http://localhost:${config.port}`);
});
