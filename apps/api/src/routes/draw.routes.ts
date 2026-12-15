import { Router } from "express";
import { drawController } from "../controllers/draw.controller";
import { adminOnly } from "../middleware/admin.middleware";

export const drawRouter = Router();
drawRouter.get("/:raffleId/proof", drawController.getProof);
drawRouter.post("/:raffleId/prepare", adminOnly, drawController.prepare);
drawRouter.post("/:raffleId/execute", adminOnly, drawController.execute);
drawRouter.get("/:raffleId/public-proof", drawController.publicProof);