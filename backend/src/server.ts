import express from "express";
import cors from "cors";
import { resolve } from "path";
import { env } from "./config/env";
import { errorMiddleware } from "./middleware/error.middleware";
import { paymentRouter } from "./routes/payment.routes";
import { drawRouter } from "./routes/draw.routes";
import { authRouter } from "./routes/auth.routes";
import { orderRouter } from "./routes/order.routes";
import { raffleRouter } from "./routes/raffle.routes";
import { ticketRouter } from "./routes/ticket.routes";

export function createServer() {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use("/prize-images", express.static(resolve(env.UPLOAD_DIR, "prizes"), {
    maxAge: env.NODE_ENV === "production" ? "1d" : 0,
  }));

  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use("/api/payments", paymentRouter);
  app.use("/api/draws", drawRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/orders", orderRouter);
  app.use("/api/raffles", raffleRouter);
  app.use("/api/tickets", ticketRouter);

  app.use(errorMiddleware);
  return app;
}

if (require.main === module) {
  createServer().listen(env.PORT, "0.0.0.0", () =>
    console.log(`API ready on port ${env.PORT}`)
  );
}
