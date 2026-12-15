import { Router } from "express";
import { raffleController } from "../controllers/raffle.controller";
import { adminOnly } from "../middleware/admin.middleware";
import { rafflePhotoUpload } from "../middleware/raffle-photo.middleware";

export const raffleRouter = Router();

// Admin
raffleRouter.get("/admin/all", adminOnly, raffleController.adminList);
raffleRouter.get("/admin/:id", adminOnly, raffleController.adminGet);
raffleRouter.post("/", adminOnly, raffleController.create);
raffleRouter.post("/:id/photo", adminOnly, rafflePhotoUpload, raffleController.uploadPhoto);
raffleRouter.patch("/:id/activate", adminOnly, raffleController.activate);
raffleRouter.patch("/:id", adminOnly, raffleController.update);
raffleRouter.patch("/:id/cancel", adminOnly, raffleController.cancel);

// Public
raffleRouter.get("/winners", raffleController.listWinners);
raffleRouter.get("/", raffleController.listActive);
raffleRouter.get("/:id", raffleController.getPublic);
