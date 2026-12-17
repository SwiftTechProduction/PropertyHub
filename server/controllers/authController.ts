import { randomInt } from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool, withPropertyTransaction } from '../propertyDb';
import { resolvePublicRegistrationRole } from '../utils/authRules';
import { sendOTPEmail } from '../utils/email';

const fields = `id AS "_id",name,email,role,is_verified AS "isVerified",profile_image AS "profileImage",phone,business_name AS "businessName"`;
const createOtp = () => String(randomInt(100000, 1000000));
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const signSessionToken = (id: number | string, role: string) => {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET harus diatur sebelum membuat sesi.');
    return jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

const sendVerification = async (email: string, otp: string) => {
    if (process.env.NODE_ENV === 'production' && !process.env.SMTP_HOST) throw new Error('SMTP belum dikonfigurasi untuk verifikasi email.');
    return sendOTPEmail(email, otp, 'account_verification');
};

export const register = async (req, res) => {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const role = resolvePublicRegistrationRole(req.body.role);
    const phone = String(req.body.phone || '').trim();
    const businessName = String(req.body.businessName || '').trim();
    if (!name || name.length > 100 || !emailPattern.test(email)) {
        return res.status(400).json({ message: 'Nama dan email valid wajib diisi.' });
    }
    if (role === 'invalid') {
        return res.status(400).json({ message: 'Role pendaftaran tidak valid.' });
    }
    if (role === 'tenant' && (!phone || phone.length > 30 || !businessName || businessName.length > 120)) {
        return res.status(400).json({ message: 'Tenant wajib mengisi nomor telepon dan nama usaha.' });
    }

    try {
        const existing = await pool.query('SELECT is_verified FROM users WHERE email=$1 AND is_deleted=FALSE', [email]);
        if (existing.rowCount) return res.status(409).json({ message: 'Email ini sudah digunakan.', ...(existing.rows[0].is_verified ? {} : { needsVerification: true, email }) });
        const otp = createOtp();
        await withPropertyTransaction(async (client) => {
            await client.query('INSERT INTO users(name,email,role,phone,business_name) VALUES($1,$2,$3,$4,$5)', [name,email,role,phone,businessName]);
            await client.query(`INSERT INTO otps(email,otp,action,expires_at) VALUES($1,$2,'account_verification',NOW()+INTERVAL '1 hour')
                ON CONFLICT(email,action) DO UPDATE SET otp=EXCLUDED.otp,expires_at=EXCLUDED.expires_at,created_at=NOW()`, [email,otp]);
        });
        await sendVerification(email, otp);
        res.status(201).json({ message: 'Kode verifikasi dikirim ke email.', email });
    } catch (error) { res.status(500).json({ message: error.message || 'Pendaftaran gagal.' }); }
};

export const resendVerificationOTP = async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!emailPattern.test(email)) {
        return res.status(400).json({ message: 'Alamat email tidak valid.' });
    }

    const account = await pool.query('SELECT is_verified FROM users WHERE email=$1 AND is_deleted=FALSE', [email]);
    if (!account.rowCount || account.rows[0].is_verified) {
        return res.json({ message: 'Jika akun belum diverifikasi, kode akan dikirim.' });
    }

    try {
        const otp = createOtp();
        await pool.query(`INSERT INTO otps(email,otp,action,expires_at) VALUES($1,$2,'account_verification',NOW()+INTERVAL '1 hour')
            ON CONFLICT(email,action) DO UPDATE SET otp=EXCLUDED.otp,expires_at=EXCLUDED.expires_at,created_at=NOW()`, [email,otp]);
        await sendVerification(email, otp);
        res.json({ message: 'Kode verifikasi dikirim ulang.' });
    } catch (error) {
        res.status(502).json({ message: error.message || 'OTP gagal dikirim ke email.' });
    }
};

export const verifyOTP = async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '');
    const password = String(req.body.password || '');
    if (!emailPattern.test(email) || !/^\d{6}$/.test(otp) || password.length < 8) {
        return res.status(400).json({ message: 'Email, OTP, dan password minimal 8 karakter wajib diisi.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const verified = await withPropertyTransaction(async (client) => {
        const valid = await client.query(`SELECT id FROM otps WHERE email=$1 AND otp=$2 AND action='account_verification' AND expires_at>NOW() FOR UPDATE`, [email,otp]);
        if (!valid.rowCount) return false;
        const account = await client.query('UPDATE users SET password=$1,is_verified=TRUE,updated_at=NOW() WHERE email=$2 AND is_deleted=FALSE AND is_verified=FALSE RETURNING id', [hashedPassword,email]);
        await client.query('DELETE FROM otps WHERE id=$1', [valid.rows[0].id]);
        return Boolean(account.rowCount);
    });
    if (!verified) {
        return res.status(400).json({ message: 'Kode OTP salah, sudah digunakan, atau kedaluwarsa.' });
    }

    res.json({ message: 'Email terverifikasi dan password tersimpan. Silakan login.' });
};

export const login = async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const result = await pool.query(`SELECT ${fields},password FROM users WHERE email=$1 AND is_deleted=FALSE`, [email]);
    const account = result.rows[0];
    if (!account?.password) {
        return res.status(400).json({ message: 'Email atau password tidak cocok.' });
    }
    const passwordMatches = await bcrypt.compare(String(req.body.password || ''), account.password);
    if (!passwordMatches) {
        return res.status(400).json({ message: 'Email atau password tidak cocok.' });
    }
    if (!account.isVerified) {
        return res.status(403).json({ message: 'Akun belum diverifikasi.', needsVerification: true, email });
    }

    const { password, ...user } = account;
    res.json({ ...user, token: signSessionToken(account._id, account.role) });
};
