import { Router } from "express";
import { orderController } from "../controllers/order.controller";
import { authRequired } from "../middleware/auth.middleware";
import { adminOnly } from "../middleware/admin.middleware";

export const orderRouter = Router();

// Buyer
orderRouter.post("/", authRequired, orderController.create);
orderRouter.get("/:id", authRequired, orderController.getMine);

// Admin
orderRouter.get("/admin/all", adminOnly, orderController.adminList);
orderRouter.get("/admin/stats", adminOnly, orderController.stats);
orderRouter.get("/:id/proof", adminOnly, orderController.getPaymentProof);
orderRouter.patch("/:id/approve", adminOnly, orderController.approvePayment);
orderRouter.patch("/:id/fail", adminOnly, orderController.markFailed);