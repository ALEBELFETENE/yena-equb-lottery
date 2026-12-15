"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.raffleRouter = void 0;
const express_1 = require("express");
const raffle_controller_1 = require("../controllers/raffle.controller");
const admin_middleware_1 = require("../middleware/admin.middleware");
const raffle_photo_middleware_1 = require("../middleware/raffle-photo.middleware");
exports.raffleRouter = (0, express_1.Router)();
// Admin
exports.raffleRouter.get("/admin/all", admin_middleware_1.adminOnly, raffle_controller_1.raffleController.adminList);
exports.raffleRouter.get("/admin/:id", admin_middleware_1.adminOnly, raffle_controller_1.raffleController.adminGet);
exports.raffleRouter.post("/", admin_middleware_1.adminOnly, raffle_controller_1.raffleController.create);
exports.raffleRouter.post("/:id/photo", admin_middleware_1.adminOnly, raffle_photo_middleware_1.rafflePhotoUpload, raffle_controller_1.raffleController.uploadPhoto);
exports.raffleRouter.patch("/:id/activate", admin_middleware_1.adminOnly, raffle_controller_1.raffleController.activate);
exports.raffleRouter.patch("/:id", admin_middleware_1.adminOnly, raffle_controller_1.raffleController.update);
exports.raffleRouter.patch("/:id/cancel", admin_middleware_1.adminOnly, raffle_controller_1.raffleController.cancel);
// Public
exports.raffleRouter.get("/", raffle_controller_1.raffleController.listActive);
exports.raffleRouter.get("/:id", raffle_controller_1.raffleController.getPublic);
