import { Router } from "express";
import { ticketController } from "../controllers/ticket.controller";
import { authRequired } from "../middleware/auth.middleware";

export const ticketRouter = Router();
ticketRouter.get("/my", authRequired, ticketController.my);