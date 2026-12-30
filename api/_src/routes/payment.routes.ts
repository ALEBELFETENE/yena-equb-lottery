import { Router } from "express";
import { paymentController } from "../controllers/payment.controller";
import { authRequired } from "../middleware/auth.middleware";
import { paymentProofUpload } from "../middleware/payment-proof.middleware";

export const paymentRouter = Router();
paymentRouter.get("/instructions", paymentController.instructions);
paymentRouter.post("/submit-proof", authRequired, paymentProofUpload, paymentController.submitProof);
