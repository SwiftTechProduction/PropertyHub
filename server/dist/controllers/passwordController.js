"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resetPassword = exports.requestPasswordReset = void 0;
const crypto_1 = require("crypto");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const propertyDb_1 = require("../propertyDb");
const email_1 = require("../utils/email");
const validEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const hashToken = (token) => (0, crypto_1.createHash)('sha256').update(token).digest('hex');
const requestPasswordReset = async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!validEmail(email)) {
        return res.status(400).json({ message: 'Alamat email tidak valid.' });
    }
    if (process.env.NODE_ENV === 'production' && !process.env.SMTP_HOST) {
        return res.status(503).json({ message: 'SMTP belum dikonfigurasi untuk reset password.' });
    }
    const account = await propertyDb_1.pool.query('SELECT id FROM users WHERE email=$1 AND is_deleted=FALSE AND password IS NOT NULL', [email]);
    if (!account.rowCount) {
        return res.json({ message: 'Jika email terdaftar, tautan reset akan dikirim.' });
    }
    const token = (0, crypto_1.randomBytes)(32).toString('hex');
    await (0, propertyDb_1.withPropertyTransaction)(async (client) => {
        await client.query('DELETE FROM password_reset_tokens WHERE user_id=$1 AND used_at IS NULL', [account.rows[0].id]);
        await client.query(`INSERT INTO password_reset_tokens(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '1 hour')`, [account.rows[0].id, hashToken(token)]);
    });
    const origin = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',')[0].replace(/\/$/, '');
    const resetUrl = `${origin}/reset-password?token=${token}`;
    try {
        await (0, email_1.sendPasswordResetEmail)(email, resetUrl);
        res.json({ message: 'Jika email terdaftar, tautan reset akan dikirim.' });
    }
    catch (error) {
        res.status(502).json({ message: error.message || 'Tautan reset gagal dikirim.' });
    }
};
exports.requestPasswordReset = requestPasswordReset;
const resetPassword = async (req, res) => {
    const token = String(req.body.token || '');
    const password = String(req.body.password || '');
    if (!/^[a-f0-9]{64}$/i.test(token) || password.length < 8) {
        return res.status(400).json({ message: 'Tautan reset dan password minimal 8 karakter wajib diisi.' });
    }
    const passwordHash = await bcryptjs_1.default.hash(password, 10);
    const updated = await (0, propertyDb_1.withPropertyTransaction)(async (client) => {
        const valid = await client.query(`SELECT id,user_id FROM password_reset_tokens
            WHERE token_hash=$1 AND expires_at>NOW() AND used_at IS NULL FOR UPDATE`, [hashToken(token)]);
        if (!valid.rowCount) {
            return false;
        }
        const account = await client.query('UPDATE users SET password=$1,updated_at=NOW() WHERE id=$2 AND is_deleted=FALSE AND password IS NOT NULL RETURNING id', [passwordHash, valid.rows[0].user_id]);
        if (!account.rowCount) {
            return false;
        }
        await client.query('UPDATE password_reset_tokens SET used_at=NOW() WHERE id=$1', [valid.rows[0].id]);
        return true;
    });
    if (!updated) {
        return res.status(400).json({ message: 'Tautan reset salah, sudah digunakan, atau kedaluwarsa.' });
    }
    res.json({ message: 'Password berhasil diatur ulang. Silakan login kembali.' });
};
exports.resetPassword = resetPassword;
