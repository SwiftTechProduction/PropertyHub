"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/** Mendaftarkan endpoint registrasi, login, dan verifikasi OTP. */
const express_1 = __importDefault(require("express"));
const authController_1 = require("../controllers/authController");
const passwordController_1 = require("../controllers/passwordController");
const profileController_1 = require("../controllers/profileController");
const googleAuthController_1 = require("../controllers/googleAuthController");
const auth_1 = require("../middleware/auth");
const router = express_1.default.Router();
router.post('/register', authController_1.register);
router.post('/login', authController_1.login);
router.post('/google', googleAuthController_1.googleLogin);
router.post('/verify-otp', authController_1.verifyOTP);
router.post('/resend-verification', authController_1.resendVerificationOTP);
router.post('/forgot-password', passwordController_1.requestPasswordReset);
router.post('/reset-password', passwordController_1.resetPassword);
router.get('/profile', auth_1.protect, profileController_1.getProfile);
router.put('/profile', auth_1.protect, profileController_1.updateProfile);
router.post('/change-email', auth_1.protect, profileController_1.requestEmailChange);
router.post('/verify-email-change', auth_1.protect, profileController_1.verifyEmailChange);
exports.default = router;
