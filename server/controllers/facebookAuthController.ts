import { createHmac } from 'crypto';
import { pool, withPropertyTransaction } from '../propertyDb';
import { signSessionToken } from './authController';
import { resolvePublicRegistrationRole } from '../utils/authRules';

export const facebookLogin = async (req, res) => {
    const appId = process.env.FACEBOOK_APP_ID;
    const appSecret = process.env.FACEBOOK_APP_SECRET;
    if (!appId || !appSecret) return res.status(503).json({ message: 'Login Facebook belum dikonfigurasi.' });
    const role = resolvePublicRegistrationRole(req.body.role);
    const accessToken = String(req.body.accessToken || '');
    if (role === 'invalid' || !accessToken || accessToken.length > 10_000) return res.status(400).json({ message: 'Role atau token Facebook tidak valid.' });

    try {
        const debugParams = new URLSearchParams({ input_token: accessToken });
        const debugResponse = await fetch(`https://graph.facebook.com/v24.0/debug_token?${debugParams}`, { headers: { Authorization: `Bearer ${appId}|${appSecret}` }, signal: AbortSignal.timeout(10000) });
        const debug = await debugResponse.json() as { data?: { is_valid?: boolean; app_id?: string; user_id?: string; expires_at?: number } };
        const token = debug.data;
        if (!debugResponse.ok || !token?.is_valid || token.app_id !== appId || !token.user_id || (token.expires_at && token.expires_at * 1000 <= Date.now())) {
            return res.status(401).json({ message: 'Token Facebook tidak valid atau kedaluwarsa.' });
        }

        const proof = createHmac('sha256', appSecret).update(accessToken).digest('hex');
        const profileParams = new URLSearchParams({ fields: 'id,name,email', appsecret_proof: proof });
        const profileResponse = await fetch(`https://graph.facebook.com/v24.0/me?${profileParams}`, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10000) });
        const identity = await profileResponse.json() as { id?: string; name?: string; email?: string };
        if (!profileResponse.ok || identity.id !== token.user_id) return res.status(401).json({ message: 'Identitas Facebook tidak valid.' });
        const email = identity.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity.email.trim()) ? identity.email.trim().toLowerCase() : null;
        const result = await withPropertyTransaction(async (client) => {
            const existing = await client.query('SELECT id,role FROM users WHERE facebook_id=$1 AND is_deleted=FALSE FOR UPDATE', [identity.id]);
            if (existing.rowCount) {
                if (existing.rows[0].role !== role) return { error: 'Role akun Facebook tidak sesuai.' };
                if (email) await client.query('UPDATE users SET facebook_email=$2 WHERE id=$1', [existing.rows[0].id,email]);
                return { id: existing.rows[0].id };
            }
            if (!email) return { error: 'Facebook harus memberikan alamat email yang valid.', status: 401 };
            const duplicate = await client.query('SELECT id FROM users WHERE email=$1', [email]);
            if (duplicate.rowCount) return { error: 'Email ini sudah digunakan. Masuk dengan metode akun sebelumnya.' };
            const created = await client.query(`INSERT INTO users(name,email,role,is_verified,facebook_id,facebook_email)
                VALUES($1,$2,$3,TRUE,$4,$2) RETURNING id`, [identity.name || email.split('@')[0],email,role,identity.id]);
            return { id: created.rows[0].id };
        });
        if (result.error) return res.status(result.status || 409).json({ message: result.error });
        const account = await pool.query(`SELECT id AS "_id",name,email,role,is_verified AS "isVerified",profile_image AS "profileImage",phone,business_name AS "businessName"
            FROM users WHERE id=$1 AND is_deleted=FALSE`, [result.id]);
        if (!account.rowCount) return res.status(401).json({ message: 'Akun tidak tersedia.' });
        return res.json({ ...account.rows[0], token: signSessionToken(result.id, role) });
    } catch {
        return res.status(502).json({ message: 'Login Facebook tidak dapat diproses. Coba lagi.' });
    }
};