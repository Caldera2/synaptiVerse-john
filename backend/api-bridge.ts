import express from "express";
import cors from "cors";
import { createAppointment } from "./src/agents/appointment-coordinator.js";

const app = express();
app.use(cors());
app.use(express.json());

app.post("/chat", (req, res) => {
  const message = String(req.body?.message ?? "").trim();
  if (!message) {
    res.status(400).json({ response: "Message is required." });
    return;
  }

  const result = createAppointment("api-bridge-user", message);
  res.status(200).json({ response: result.response });
});

const port = Number.parseInt(process.env.PORT ?? "8080", 10);
const host = process.env.HOST ?? "0.0.0.0";

app.listen(port, host, () => {
  console.log(`API bridge listening on http://${host}:${port}`);
});
