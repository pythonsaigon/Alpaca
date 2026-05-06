import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import dotenv from "dotenv";
import cors from "cors";
import Alpaca from "@alpacahq/alpaca-trade-api";

dotenv.config();

// Initialize Alpaca with lazy loading inside routes to prevent crash if keys are missing
const getAlpaca = () => {
  const keyId = process.env.ALPACA_API_KEY;
  const secretKey = process.env.ALPACA_SECRET_KEY;
  const paper = process.env.ALPACA_PAPER_TRADING === "true";

  if (!keyId || keyId === "MY_ALPACA_API_KEY" || !secretKey || secretKey === "MY_ALPACA_SECRET_KEY") {
    throw new Error("Alpaca API credentials missing. Please set ALPACA_API_KEY and ALPACA_SECRET_KEY in the Secrets panel.");
  }

  return new Alpaca({
    keyId,
    secretKey,
    paper,
    usePolygon: false,
  });
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Fetch account info
  app.get("/api/account", async (req, res) => {
    try {
      const alpaca = getAlpaca();
      const account = await alpaca.getAccount();
      res.json(account);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Fetch historical data for a symbol
  app.get("/api/history/:symbol", async (req, res) => {
    try {
      const { symbol } = req.params;
      const { start, end, timeframe = "1Day" } = req.query;
      const alpaca = getAlpaca();

      const bars = alpaca.getBarsV2(
        symbol,
        {
          start: start as string,
          end: end as string,
          timeframe: timeframe as any,
        }
      );

      const barList = [];
      for await (const b of bars) {
        barList.push(b);
      }

      res.json(barList);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Execute a trade
  app.post("/api/order", async (req, res) => {
    try {
      const { symbol, qty, side, type = "market", time_in_force = "gtc" } = req.body;
      const alpaca = getAlpaca();

      const order = await alpaca.createOrder({
        symbol,
        qty: parseFloat(qty),
        side,
        type,
        time_in_force,
      });

      res.json(order);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
