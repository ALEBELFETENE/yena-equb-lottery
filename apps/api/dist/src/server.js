"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createServer = createServer;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const path_1 = require("path");
const env_1 = require("./config/env");
const error_middleware_1 = require("./middleware/error.middleware");
const payment_routes_1 = require("./routes/payment.routes");
const draw_routes_1 = require("./routes/draw.routes");
const auth_routes_1 = require("./routes/auth.routes");
const order_routes_1 = require("./routes/order.routes");
const raffle_routes_1 = require("./routes/raffle.routes");
const ticket_routes_1 = require("./routes/ticket.routes");
function createServer() {
    const app = (0, express_1.default)();
    app.use((0, cors_1.default)());
    app.use(express_1.default.json());
    app.use("/prize-images", express_1.default.static((0, path_1.resolve)(env_1.env.UPLOAD_DIR, "prizes"), {
        maxAge: env_1.env.NODE_ENV === "production" ? "1d" : 0,
    }));
    app.get("/health", (_req, res) => res.json({ ok: true }));
    app.use("/api/payments", payment_routes_1.paymentRouter);
    app.use("/api/draws", draw_routes_1.drawRouter);
    app.use("/api/auth", auth_routes_1.authRouter);
    app.use("/api/orders", order_routes_1.orderRouter);
    app.use("/api/raffles", raffle_routes_1.raffleRouter);
    app.use("/api/tickets", ticket_routes_1.ticketRouter);
    app.use(error_middleware_1.errorMiddleware);
    return app;
}
if (require.main === module) {
    createServer().listen(env_1.env.PORT, () => console.log(`API ready on http://localhost:${env_1.env.PORT}`));
}
