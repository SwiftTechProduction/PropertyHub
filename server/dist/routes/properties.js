"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const catalogController_1 = require("../controllers/catalogController");
const router = express_1.default.Router();
router.get('/', catalogController_1.getProperties);
router.get('/:id/calendar', catalogController_1.getPropertyCalendar);
router.get('/:id', catalogController_1.getPropertyById);
exports.default = router;
