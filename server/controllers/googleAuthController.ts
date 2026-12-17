import { OAuth2Client } from 'google-auth-library';
import { pool, withPropertyTransaction } from '../propertyDb';
import { signSessionToken } from './authController';
import { resolvePublicRegistrationRole } from '../utils/authRules';

const oauthClient = () => {
    if (!process.env.GOOGLE_CLIENT_ID) throw new Error('GOOGLE_CLIENT_ID belum dikonfigurasi.');
    return new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
};

export const googleLogin = async (req, res) => {
    try {
        const role = resolvePublicRegistrationRole(req.body.role);
        const idToken = String(req.body.idToken || '');
        if (role === 'invalid' || !idToken || idToken.length > 10_000) {
            return res.status(400).json({ message: 'Role atau token Google tidak valid.' });
        }

        const ticket = await oauthClient().verifyIdToken({ idToken, audience: process.env.GOOGLE_CLIENT_ID });
        const identity = ticket.getPayload();
        if (!identity?.sub || !identity.email || !identity.email_verified) {
            return res.status(401).json({ message: 'Identitas atau email Google belum terverifikasi.' });
        }

        const email = identity.email.toLowerCase();
        const result = await withPropertyTransaction(async (client) => {
            const linked = await client.query('SELECT id,role FROM users WHERE google_id=$1 AND is_deleted=FALSE FOR UPDATE', [identity.sub]);
            if (linked.rowCount) {
                if (linked.rows[0].role !== role) {
                    throw new Error(`Akun Google ini sudah terdaftar sebagai ${linked.rows[0].role}.`);
                }
                await client.query('UPDATE users SET google_email=$2 WHERE id=$1', [linked.rows[0].id,email]);
                return linked.rows[0].id;
            }

            const existing = await client.query('SELECT id,role,google_id FROM users WHERE email=$1 AND is_deleted=FALSE FOR UPDATE', [email]);
            if (existing.rowCount && existing.rows[0].role !== role) {
                throw new Error(`Akun email ini sudah terdaftar sebagai ${existing.rows[0].role}.`);
            }
            if (existing.rowCount) {
                if (existing.rows[0].google_id) {
                    throw new Error('Email ini sudah terhubung ke akun Google lain.');
                }
                await client.query('UPDATE users SET google_id=$2,google_email=$3,is_verified=TRUE,updated_at=NOW() WHERE id=$1', [existing.rows[0].id,identity.sub,email]);
                return existing.rows[0].id;
            }

            const phone = String(req.body.phone || '').trim();
            const businessName = String(req.body.businessName || '').trim();
            if (role === 'tenant' && (phone.length > 30 || businessName.length > 120)) {
                throw new Error('Nomor telepon maksimal 30 karakter dan nama usaha maksimal 120 karakter.');
            }

            const created = await client.query(`INSERT INTO users(name,email,role,is_verified,profile_image,phone,business_name,google_id,google_email)
                VALUES($1,$2,$3,TRUE,$4,$5,$6,$7,$2) RETURNING id`, [identity.name || email.split('@')[0],email,role,identity.picture || '',phone,businessName,identity.sub]);
            return created.rows[0].id;
        });
        const account = await pool.query(`SELECT id AS "_id",name,email,role,is_verified AS "isVerified",profile_image AS "profileImage",phone,business_name AS "businessName"
            FROM users WHERE id=$1`, [result]);
        res.json({ ...account.rows[0], token: signSessionToken(result, role) });
    } catch (error) {
        res.status(401).json({ message: error.message || 'Login Google gagal diverifikasi.' });
    }
};
