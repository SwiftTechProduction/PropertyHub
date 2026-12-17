"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyEmailChange = exports.requestEmailChange = exports.updateProfile = exports.getProfile = void 0;
const crypto_1 = require("crypto");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const propertyDb_1 = require("../propertyDb");
const email_1 = require("../utils/email");
const rentalRules_1 = require("../utils/rentalRules");
const profileFields = `id AS "_id",name,email,role,is_verified AS "isVerified",profile_image AS "profileImage",
    phone,business_name AS "businessName",pending_email AS "pendingEmail",created_at AS "createdAt",
    (password IS NOT NULL) AS "hasPassword",
    (google_id IS NOT NULL) AS "googleConnected",google_email AS "googleEmail"`;
const getProfile = async (req, res) => {
    const result = await propertyDb_1.pool.query(`SELECT ${profileFields} FROM users WHERE id=$1 AND is_deleted=FALSE`, [req.user.id]);
    if (!result.rowCount)
        return res.status(404).json({ message: 'Profil tidak ditemukan.' });
    res.json(result.rows[0]);
};
exports.getProfile = getProfile;
const updateProfile = async (req, res) => {
    const { name, currentPassword, newPassword, phone, businessName } = req.body;
    const image = req.body.profileImage;
    const validImage = image === undefined || image === null || image === '' || (0, rentalRules_1.isValidImageDataUrl)(image, ['image/jpeg', 'image/png', 'image/gif'], 1_000_000);
    if (name !== undefined && (!String(name).trim() || String(name).length > 100)) {
        return res.status(400).json({ message: 'Nama wajib diisi dan maksimal 100 karakter.' });
    }
    if (phone !== undefined && String(phone).length > 30) {
        return res.status(400).json({ message: 'Nomor telepon maksimal 30 karakter.' });
    }
    if (businessName !== undefined && String(businessName).length > 120) {
        return res.status(400).json({ message: 'Nama usaha maksimal 120 karakter.' });
    }
    if (!validImage) {
        return res.status(400).json({ message: 'Foto profil harus JPG, PNG, GIF dan maksimal 1 MB.' });
    }
    try {
        await (0, propertyDb_1.withPropertyTransaction)(async (client) => {
            if (newPassword)
                await changePassword(client, req.user.id, currentPassword, newPassword);
            await client.query(`UPDATE users SET name=COALESCE($1,name),profile_image=COALESCE($2,profile_image),
                phone=COALESCE($3,phone),business_name=COALESCE($4,business_name),updated_at=NOW() WHERE id=$5`, [name?.trim() || null, image || null, phone?.trim() || null, businessName?.trim() || null, req.user.id]);
        });
        res.json({ message: 'Profil berhasil diperbarui.' });
    }
    catch (error) {
        res.status(400).json({ message: error.message || 'Profil belum dapat diperbarui.' });
    }
};
exports.updateProfile = updateProfile;
const changePassword = async (client, userId, currentPassword, newPassword) => {
    if (String(newPassword).length < 8 || !currentPassword) {
        throw new Error('Password saat ini dan password baru minimal 8 karakter wajib diisi.');
    }
    const user = await client.query('SELECT password FROM users WHERE id=$1 FOR UPDATE', [userId]);
    if (!user.rows[0]?.password) {
        throw new Error('Password saat ini tidak benar.');
    }
    const passwordMatches = await bcryptjs_1.default.compare(currentPassword, user.rows[0].password);
    if (!passwordMatches) {
        throw new Error('Password saat ini tidak benar.');
    }
    await client.query('UPDATE users SET password=$1,updated_at=NOW() WHERE id=$2', [await bcryptjs_1.default.hash(newPassword, 10), userId]);
};
const requestEmailChange = async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        return res.status(400).json({ message: 'Alamat email baru tidak valid.' });
    const account = await propertyDb_1.pool.query('SELECT password,google_id FROM users WHERE id=$1 AND is_deleted=FALSE', [req.user.id]);
    if (!account.rowCount)
        return res.status(404).json({ message: 'Profil tidak ditemukan.' });
    if (!account.rows[0].password && !account.rows[0].google_id)
        return res.status(400).json({ message: 'Masuk kembali melalui Google sebelum mengganti email.' });
    const duplicate = await propertyDb_1.pool.query('SELECT 1 FROM users WHERE email=$1 AND id<>$2', [email, req.user.id]);
    if (duplicate.rowCount)
        return res.status(409).json({ message: 'Email tersebut sudah digunakan.' });
    if (process.env.NODE_ENV === 'production' && !process.env.SMTP_HOST)
        return res.status(503).json({ message: 'SMTP belum dikonfigurasi untuk verifikasi email.' });
    const otp = String((0, crypto_1.randomInt)(100000, 1000000));
    await (0, propertyDb_1.withPropertyTransaction)(async (client) => {
        await client.query('UPDATE users SET pending_email=$1 WHERE id=$2', [email, req.user.id]);
        await client.query(`INSERT INTO otps(email,otp,action,expires_at) VALUES($1,$2,'email_change',NOW()+INTERVAL '1 hour')
            ON CONFLICT(email,action) DO UPDATE SET otp=EXCLUDED.otp,expires_at=EXCLUDED.expires_at,created_at=NOW()`, [email, otp]);
    });
    try {
        await (0, email_1.sendOTPEmail)(email, otp, 'email_change');
        res.json({ message: 'Kode verifikasi dikirim ke alamat email baru.' });
    }
    catch (error) {
        res.status(502).json({ message: error.message || 'Kode verifikasi gagal dikirim.' });
    }
};
exports.requestEmailChange = requestEmailChange;
const verifyEmailChange = async (req, res) => {
    const otp = String(req.body.otp || '');
    const updated = await (0, propertyDb_1.withPropertyTransaction)(async (client) => {
        const valid = await client.query(`SELECT id FROM otps WHERE email=(SELECT pending_email FROM users WHERE id=$1)
            AND otp=$2 AND action='email_change' AND expires_at>NOW() FOR UPDATE`, [req.user.id, otp]);
        if (!valid.rowCount)
            return false;
        await client.query('UPDATE users SET email=pending_email,pending_email=NULL,is_verified=TRUE,updated_at=NOW() WHERE id=$1', [req.user.id]);
        await client.query('DELETE FROM otps WHERE id=$1', [valid.rows[0].id]);
        return true;
    });
    if (!updated)
        return res.status(400).json({ message: 'Kode email salah atau sudah kedaluwarsa.' });
    res.json({ message: 'Email berhasil diperbarui dan diverifikasi. Silakan login kembali.' });
};
exports.verifyEmailChange = verifyEmailChange;
