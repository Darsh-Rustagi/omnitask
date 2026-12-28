import express from "express";

export const app = express();

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.PAYMENT_API_KEY || "";

app.get("/health", (_req, res) => {
  res.json({ ok: true, hasKey: Boolean(API_KEY) });
});

app.post("/orders", (req, res) => {
  res.status(201).json({ id: "ord_1" });
});

export function start() {
  return app.listen(PORT);
}
