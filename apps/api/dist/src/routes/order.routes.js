"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderRouter = void 0;
const express_1 = require("express");
const order_controller_1 = require("../controllers/order.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const admin_middleware_1 = require("../middleware/admin.middleware");
exports.orderRouter = (0, express_1.Router)();
// Buyer
exports.orderRouter.post("/", auth_middleware_1.authRequired, order_controller_1.orderController.create);
exports.orderRouter.get("/:id", auth_middleware_1.authRequired, order_controller_1.orderController.getMine);
// Admin
exports.orderRouter.get("/admin/all", admin_middleware_1.adminOnly, order_controller_1.orderController.adminList);
exports.orderRouter.get("/admin/stats", admin_middleware_1.adminOnly, order_controller_1.orderController.stats);
exports.orderRouter.get("/:id/proof", admin_middleware_1.adminOnly, order_controller_1.orderController.getPaymentProof);
exports.orderRouter.patch("/:id/approve", admin_middleware_1.adminOnly, order_controller_1.orderController.approvePayment);
exports.orderRouter.patch("/:id/fail", admin_middleware_1.adminOnly, order_controller_1.orderController.markFailed);
