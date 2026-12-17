"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendPasswordResetEmail = exports.sendOTPEmail = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
const titles = {
    account_verification: 'Verifikasi akun PropertyHub',
    email_change: 'Verifikasi email PropertyHub'
};
const createMailer = () => {
    const host = process.env.SMTP_HOST;
    const user = process.env.EMAIL_USER || process.env.SMTP_USER;
    const pass = process.env.EMAIL_PASS || process.env.SMTP_PASS;
    if (!host || !user || !pass)
        throw new Error('SMTP_HOST, EMAIL_USER, dan EMAIL_PASS harus diatur.');
    return {
        sender: process.env.MAIL_FROM || `PropertyHub <${user}>`,
        mailer: nodemailer_1.default.createTransport({
            host, port: Number(process.env.SMTP_PORT || 587), secure: process.env.SMTP_SECURE === 'true',
            auth: { user, pass }
        })
    };
};
const sendOTPEmail = async (email, otp, type) => {
    const transport = createMailer();
    const validity = '1 jam';
    try {
        await transport.mailer.sendMail({
            from: transport.sender,
            to: email,
            subject: titles[type],
            text: `Kode PropertyHub: ${otp}. Kode berlaku selama ${validity}.`,
            html: `<main style="font:16px Arial;color:#23332d;max-width:520px;margin:auto;padding:32px"><h1>${titles[type]}</h1><p>Kode berlaku selama ${validity}.</p><strong style="font-size:32px;letter-spacing:8px;color:#214f40">${otp}</strong></main>`
        });
    }
    catch (error) {
        console.error('Email OTP PropertyHub gagal dikirim:', error instanceof Error ? error.message : 'Kesalahan SMTP');
        throw new Error('Email OTP gagal dikirim. Periksa EMAIL_USER dan gunakan Gmail App Password yang valid.');
    }
};
exports.sendOTPEmail = sendOTPEmail;
const sendPasswordResetEmail = async (email, resetUrl) => {
    const transport = createMailer();
    try {
        await transport.mailer.sendMail({ from: transport.sender, to: email, subject: 'Atur ulang kata sandi PropertyHub',
            text: `Buka tautan sekali pakai berikut untuk mengatur ulang password: ${resetUrl}`,
            html: `<main style="font:16px Arial;color:#23332d;max-width:520px;margin:auto;padding:32px"><h1>Atur ulang kata sandi</h1><p>Tautan ini hanya dapat digunakan sekali dan berlaku satu jam.</p><a href="${resetUrl}" style="display:inline-block;background:#214f40;color:white;padding:12px 18px;text-decoration:none">Buat password baru</a></main>` });
    }
    catch (error) {
        console.error('Email reset password PropertyHub gagal dikirim:', error instanceof Error ? error.message : 'Kesalahan SMTP');
        throw new Error('Email reset password gagal dikirim. Periksa EMAIL_USER dan Gmail App Password.');
    }
};
exports.sendPasswordResetEmail = sendPasswordResetEmail;
