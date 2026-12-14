import jwt from 'jsonwebtoken';
import type { JwtPayload } from 'jsonwebtoken';
import { pool } from '../propertyDb';

/** Memvalidasi bearer token dan memuat identitas akun ke dalam request. */
export const protect = async (req, res, next) => {
    const authorization = req.headers.authorization;
    if (!authorization || !authorization.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }

    try {
        const secret = process.env.JWT_SECRET;
        if (!secret) throw new Error('JWT_SECRET is not configured');
        const decoded = jwt.verify(authorization.slice(7), secret) as JwtPayload & { id: number | string };
        const user = await pool.query(
            `SELECT id AS "_id", name, email, role, is_verified AS "isVerified"
             FROM users WHERE id = $1 AND is_deleted = FALSE`,
            [decoded.id]
        );
        if (!user.rowCount) return res.status(401).json({ message: 'Not authorized, user not found' });
        if (!user.rows[0].isVerified) return res.status(403).json({ message: 'Akun harus diverifikasi sebelum menggunakan fitur ini.', needsVerification: true });
        req.user = user.rows[0];
        req.user.id = req.user._id;
        next();
    } catch (error) {
        res.status(401).json({ message: 'Not authorized, token failed' });
    }
};
