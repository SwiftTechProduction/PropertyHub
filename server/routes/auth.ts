/** Mendaftarkan endpoint registrasi, login, dan verifikasi OTP. */
import express from 'express';
import {
    login,
    register,
    resendVerificationOTP,
    verifyOTP
} from '../controllers/authController';
import { requestPasswordReset, resetPassword } from '../controllers/passwordController';
import { getProfile, requestEmailChange, updateProfile, verifyEmailChange } from '../controllers/profileController';
import { googleLogin } from '../controllers/googleAuthController';
import { facebookLogin } from '../controllers/facebookAuthController';
import { protect } from '../middleware/auth';
const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/google', googleLogin);
router.post('/facebook', facebookLogin);
router.post('/verify-otp', verifyOTP);
router.post('/resend-verification', resendVerificationOTP);
router.post('/forgot-password', requestPasswordReset);
router.post('/reset-password', resetPassword);
router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);
router.post('/change-email', protect, requestEmailChange);
router.post('/verify-email-change', protect, verifyEmailChange);

export default router;
