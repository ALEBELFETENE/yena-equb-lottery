"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ticketRouter = void 0;
const express_1 = require("express");
const ticket_controller_1 = require("../controllers/ticket.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
exports.ticketRouter = (0, express_1.Router)();
exports.ticketRouter.get("/my", auth_middleware_1.authRequired, ticket_controller_1.ticketController.my);
