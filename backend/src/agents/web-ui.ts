import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createAppointment } from "./appointment-coordinator.js";

const app = express();
app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDistDir = path.resolve(__dirname, "../../../../frontend/dist");

app.post("/chat", (req, res) => {
  const message = String(req.body?.message ?? "").trim();
  if (!message) {
    res.status(400).json({ response: "Message is required." });
    return;
  }

  const result = createAppointment("web-ui-user", message);
  res.status(200).json({ response: result.response });
});

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "healthy",
    service: "ClinicaFlow Healthcare UI",
  });
});

app.use(express.static(frontendDistDir));

app.get(/.*/, (_req, res) => {
  res.sendFile(path.join(frontendDistDir, "index.html"));
});

const port = Number.parseInt(process.env.PORT ?? "8000", 10);
const host = process.env.HOST ?? "0.0.0.0";

app.listen(port, host, () => {
  console.log(`ClinicaFlow web UI running at http://${host}:${port}`);
});
