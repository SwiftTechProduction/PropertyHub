import { pool, withPropertyTransaction } from '../propertyDb';
import { queueBookingEmail, sendPendingBookingEmails } from '../utils/bookingEmails';
import { isValidImageDataUrl, isValidIsoDate, isValidStayRange } from '../utils/rentalRules';
import { indonesiaToday, nightlyPriceSql } from '../utils/indonesiaHolidays';
import { availableUnitsSql, openRoomSql } from '../utils/roomInventory';
import { cancelXenditBooking } from './xenditController';

export const syncRentalBookingStates = async () => {
    await pool.query(
        `WITH updated AS (UPDATE bookings SET status = CASE
            WHEN status = 'waiting_for_payment' AND gateway_order_id IS NULL AND (proof_deadline <= NOW() OR payment_deadline <= NOW()) THEN 'expired'
            WHEN status = 'confirmed' AND check_out <= (NOW() AT TIME ZONE 'Asia/Jakarta')::date THEN 'completed'
            ELSE status END, updated_at = NOW()
         WHERE (status = 'waiting_for_payment' AND gateway_order_id IS NULL AND (proof_deadline <= NOW() OR payment_deadline <= NOW()))
                OR (status = 'confirmed' AND check_out <= (NOW() AT TIME ZONE 'Asia/Jakarta')::date)
            RETURNING id,status), queued AS (INSERT INTO booking_email_queue(booking_id,event) SELECT id,'expired' FROM updated WHERE status='expired') SELECT COUNT(*) FROM updated`
    );
};

export const createRentalBooking = async (req, res) => {
    const { propertyId, roomId, checkIn, checkOut, guests } = req.body;
    const guestCount = Number(guests);
    if (!propertyId || !roomId || !isValidStayRange(checkIn, checkOut) || !Number.isInteger(guestCount) || guestCount < 1 || guestCount > 9999) {
        return res.status(400).json({ message: 'Properti, kamar, tanggal menginap, dan jumlah tamu harus valid.' });
    }
    if (checkIn < indonesiaToday()) {
        return res.status(400).json({ message: 'Tanggal check-in tidak boleh di masa lalu.' });
    }

    try {
        await syncRentalBookingStates();
        const bookingId = await withPropertyTransaction(async (client) => {
            const room = await client.query(
                `SELECT r.id, r.capacity, r.total_units, r.base_price, p.id AS property_id
                 FROM property_rooms r JOIN properties p ON p.id = r.property_id
                 WHERE r.id = $1 AND p.id = $2 AND p.is_active = TRUE FOR UPDATE OF r`, [roomId, propertyId]
            );
            if (!room.rowCount || Number(room.rows[0].capacity) < guestCount) throw new Error('Tipe kamar tidak tersedia untuk jumlah tamu tersebut.');
            const availability = await client.query(`SELECT BOOL_AND(${openRoomSql('r', 'dates.stay_date')} AND ${availableUnitsSql('r', 'dates.stay_date')} > 0) AS available
                FROM property_rooms r CROSS JOIN generate_series($2::date,$3::date-1,interval '1 day') dates(stay_date) WHERE r.id=$1`, [roomId, checkIn, checkOut]);
            if (!availability.rows[0].available) throw new Error('Kamar sudah tidak tersedia pada tanggal tersebut.');

            const nights = Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86400000);
            let amount = 0;
            for (let offset = 0; offset < nights; offset += 1) {
                const date = new Date(Date.parse(`${checkIn}T00:00:00Z`) + offset * 86400000).toISOString().slice(0, 10);
                                const price = await client.query(
                                        `SELECT ${nightlyPriceSql('$1::numeric', 'rule', '$4::date')} AS price FROM (SELECT 1) AS day
                                         LEFT JOIN LATERAL (SELECT adjustment_type, adjustment_value FROM price_rules
                                                WHERE property_id=$2 AND (room_id=$3 OR room_id IS NULL)
                                                    AND starts_on<=$4::date AND ends_on>=$4::date
                                                ORDER BY (room_id IS NOT NULL) DESC, created_at DESC LIMIT 1) rule ON TRUE`,
                                        [Number(room.rows[0].base_price), propertyId, roomId, date]
                                );
                                amount += Number(price.rows[0].price);
            }
                            if (req.body.expectedAmount !== undefined && Number(req.body.expectedAmount) !== amount) {
                                throw new Error('Harga telah berubah. Muat ulang halaman untuk melihat harga terbaru.');
                            }
            const created = await client.query(
                `INSERT INTO bookings (property_id, room_id, user_id, check_in, check_out, guests, amount)
                 VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
                [propertyId, roomId, req.user.id, checkIn, checkOut, guestCount, amount]
            );
            await client.query(`INSERT INTO notifications(user_id,booking_id,message) VALUES($1,$2,$3)`, [req.user.id, created.rows[0].id, `Booking #${created.rows[0].id} dibuat. Lanjutkan pembayaran dalam 1 jam.`]);
            await queueBookingEmail(client, created.rows[0].id, 'created');
            return created.rows[0].id;
        });
        const result = await pool.query(
            `SELECT b.id AS "_id", b.check_in::text AS "checkIn", b.check_out::text AS "checkOut", b.guests,
                    b.amount, b.status, p.title AS "propertyTitle", r.name AS "roomName"
             FROM bookings b JOIN properties p ON p.id = b.property_id JOIN property_rooms r ON r.id = b.room_id
             WHERE b.id = $1`, [bookingId]
        );
        await sendPendingBookingEmails(1).catch(() => 0);
        res.status(201).json(result.rows[0]);
    } catch (error) {
        res.status(409).json({ message: error.message || 'Pemesanan gagal dibuat.' });
    }
};

export const getMyRentalBookings = async (req, res) => {
    await syncRentalBookingStates();
    if ((req.query.from && !isValidIsoDate(String(req.query.from))) || (req.query.to && !isValidIsoDate(String(req.query.to)))) return res.status(400).json({ message: 'Tanggal filter order tidak valid.' });
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 10));
    const search = String(req.query.search || '').trim();
    const status = ['waiting_for_payment','waiting_for_confirmation','confirmed','completed','rejected','cancelled','expired'].includes(String(req.query.status)) ? String(req.query.status) : '';
    const result = await pool.query(
        `SELECT b.id AS "_id", b.check_in::text AS "checkIn", b.check_out::text AS "checkOut", b.guests,
                b.amount, b.status, b.payment_proof AS "paymentProof", b.proof_deadline AS "paymentDeadline",b.created_at AS "createdAt",b.gateway_order_id AS "gatewayOrderId",b.gateway_provider AS "gatewayProvider",b.gateway_amount AS "gatewayAmount",b.gateway_currency AS "gatewayCurrency",
                p.id AS "propertyId",p.title AS "propertyTitle", p.city, p.image, r.name AS "roomName",
                u.name AS "tenantName", u.email AS "tenantEmail",
                EXISTS (SELECT 1 FROM property_reviews pr WHERE pr.booking_id = b.id) AS "hasReview"
         FROM bookings b JOIN properties p ON p.id = b.property_id JOIN property_rooms r ON r.id = b.room_id
         JOIN users u ON u.id = p.tenant_id WHERE b.user_id = $1
           AND ($2='' OR b.id::text ILIKE '%'||$2||'%' OR p.title ILIKE '%'||$2||'%')
                     AND ($3='' OR b.status=$3) AND ($4::date IS NULL OR b.check_in >= $4::date) AND ($5::date IS NULL OR b.check_in <= $5::date)
                 ORDER BY b.created_at DESC LIMIT $6 OFFSET $7`,
                [req.user.id, search, status, validOptionalDate(req.query.from), validOptionalDate(req.query.to), pageSize, (page - 1) * pageSize]
    );
    const count = await pool.query(`SELECT COUNT(*)::int AS total FROM bookings b JOIN properties p ON p.id=b.property_id
        WHERE b.user_id=$1 AND ($2='' OR b.id::text ILIKE '%'||$2||'%' OR p.title ILIKE '%'||$2||'%')
                AND ($3='' OR b.status=$3) AND ($4::date IS NULL OR b.check_in >= $4::date) AND ($5::date IS NULL OR b.check_in <= $5::date)`,
                [req.user.id, search, status, validOptionalDate(req.query.from), validOptionalDate(req.query.to)]);
    res.json({ items: result.rows, total: count.rows[0].total, page, pageSize, pageCount: Math.ceil(count.rows[0].total / pageSize) });
};

const validOptionalDate = (value: unknown) => {
    const date = String(value || '');
    return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
};

export const getTenantRentalBookings = async (req, res) => {
    await syncRentalBookingStates();
    if ((req.query.from && !isValidIsoDate(String(req.query.from))) || (req.query.to && !isValidIsoDate(String(req.query.to)))) return res.status(400).json({ message: 'Tanggal filter order tidak valid.' });
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 10));
    const status = ['waiting_for_payment','waiting_for_confirmation','confirmed','completed','rejected','cancelled','expired'].includes(String(req.query.status)) ? String(req.query.status) : '';
    const search = String(req.query.search || '').trim();
    const filters = [req.user.id, status, search, validOptionalDate(req.query.from), validOptionalDate(req.query.to)];
    const source = `FROM bookings b JOIN properties p ON p.id=b.property_id JOIN property_rooms r ON r.id=b.room_id JOIN users u ON u.id=b.user_id
        WHERE p.tenant_id=$1 AND ($2='' OR b.status=$2) AND ($3='' OR b.id::text ILIKE '%'||$3||'%' OR u.name ILIKE '%'||$3||'%')
        AND ($4::date IS NULL OR b.check_in >= $4::date) AND ($5::date IS NULL OR b.check_in <= $5::date)`;
    const [rows, count] = await Promise.all([
        pool.query(`SELECT b.id AS "_id",b.check_in::text AS "checkIn",b.check_out::text AS "checkOut",b.guests,b.amount,b.status,
            b.payment_proof AS "paymentProof",p.title AS "propertyTitle",r.name AS "roomName",u.name AS "guestName",u.email AS "guestEmail"
            ${source} ORDER BY b.created_at DESC LIMIT $6 OFFSET $7`, [...filters, pageSize, (page - 1) * pageSize]),
        pool.query(`SELECT COUNT(*)::int AS total ${source}`, filters)
    ]);
    res.json({ items: rows.rows, total: count.rows[0].total, page, pageSize, pageCount: Math.ceil(count.rows[0].total / pageSize) });
};

export const cancelRentalBooking = async (req, res) => {
    const result = req.user.role === 'tenant'
        ? await pool.query(`WITH updated AS (UPDATE bookings b SET status='cancelled',updated_at=NOW() FROM properties p
            WHERE b.property_id=p.id AND p.tenant_id=$2 AND b.id=$1 AND b.status='waiting_for_payment' AND b.gateway_order_id IS NULL RETURNING b.id),
            queued AS (INSERT INTO booking_email_queue(booking_id,event) SELECT id,'cancelled' FROM updated) SELECT id FROM updated`, [req.params.id, req.user.id])
        : await pool.query(`WITH updated AS (UPDATE bookings SET status='cancelled',updated_at=NOW()
            WHERE id=$1 AND user_id=$2 AND status='waiting_for_payment' AND gateway_order_id IS NULL RETURNING id),
            queued AS (INSERT INTO booking_email_queue(booking_id,event) SELECT id,'cancelled' FROM updated) SELECT id FROM updated`, [req.params.id, req.user.id]);
    if (!result.rowCount) {
        const outcome = await cancelXenditBooking(req.params.id, req.user);
        if (outcome.code === 200) await sendPendingBookingEmails(1).catch(() => 0);
        return res.status(outcome.code).json({ message: outcome.message });
    }
    await sendPendingBookingEmails(1).catch(() => 0);
    res.json({ message: 'Booking berhasil dibatalkan.' });
};

export const reviewCompletedStay = async (req, res) => {
    const rating = Number(req.body.rating);
    const comment = String(req.body.comment || '').trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length > 1500) {
        return res.status(400).json({ message: 'Rating harus 1–5 dan komentar maksimal 1.500 karakter.' });
    }
    const result = await pool.query(
        `INSERT INTO property_reviews (property_id, user_id, booking_id, rating, comment)
         SELECT property_id, user_id, id, $3, $4 FROM bookings
         WHERE id = $1 AND user_id = $2 AND status = 'completed'
         ON CONFLICT (booking_id) DO NOTHING RETURNING id`,
        [req.params.id, req.user.id, rating, comment]
    );
    if (!result.rowCount) return res.status(409).json({ message: 'Ulasan hanya dapat diberikan sekali setelah masa menginap selesai.' });
    res.status(201).json({ message: 'Terima kasih, ulasanmu berhasil dikirim.' });
};

export const submitPaymentProof = async (req, res) => {
    const proof = String(req.body.paymentProof || '').trim();
    if (!isValidImageDataUrl(proof, ['image/jpeg', 'image/png'], 1_000_000)) return res.status(400).json({ message: 'Bukti harus berupa JPG/PNG maksimal 1 MB.' });
    const result = await pool.query(
        `WITH updated AS (UPDATE bookings SET payment_proof = $1, status = 'waiting_for_confirmation', updated_at = NOW()
         WHERE id = $2 AND user_id = $3 AND status = 'waiting_for_payment' AND gateway_order_id IS NULL AND proof_deadline > NOW() AND payment_deadline > NOW() RETURNING id),
         queued AS (INSERT INTO booking_email_queue(booking_id,event) SELECT id,'proof_submitted' FROM updated) SELECT id FROM updated`, [proof, req.params.id, req.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ message: 'Booking tidak ditemukan atau sudah diproses.' });
    await sendPendingBookingEmails(1).catch(() => 0);
    res.json({ message: 'Bukti pembayaran terkirim untuk konfirmasi tenant.' });
};

export const updateRentalBookingStatus = async (req, res) => {
    if (!['confirmed', 'rejected'].includes(req.body.status)) return res.status(400).json({ message: 'Status keputusan tidak valid.' });
    const result = await pool.query(
        `WITH updated AS (UPDATE bookings b SET status = CASE WHEN $1='rejected' THEN 'waiting_for_payment' ELSE 'confirmed' END,
            payment_proof = CASE WHEN $1='rejected' THEN '' ELSE payment_proof END,
            proof_deadline = CASE WHEN $1='rejected' THEN NOW() + INTERVAL '1 hour' ELSE proof_deadline END,
            updated_at = NOW()
         FROM properties p WHERE b.property_id = p.id AND p.tenant_id = $2 AND b.id = $3
                       AND b.status = 'waiting_for_confirmation' RETURNING b.id,b.user_id,LEAST(b.proof_deadline,b.payment_deadline) AS deadline),
                 notified AS (INSERT INTO notifications(user_id,booking_id,message)
                     SELECT user_id,id,CASE WHEN $1='confirmed' THEN 'Pembayaran booking #'||id||' telah diterima.' ELSE 'Bukti pembayaran booking #'||id||' ditolak. Silakan unggah ulang.' END FROM updated),
                 queued AS (INSERT INTO booking_email_queue(booking_id,event,payment_deadline)
                     SELECT id,CASE WHEN $1='confirmed' THEN 'confirmed' ELSE 'payment_rejected' END,deadline FROM updated)
                 SELECT id,user_id FROM updated`,
        [req.body.status, req.user.id, req.params.id]
    );
    if (!result.rowCount) return res.status(404).json({ message: 'Booking menunggu konfirmasi tidak ditemukan.' });
    await sendPendingBookingEmails(1).catch(() => 0);
    res.json({ message: req.body.status === 'confirmed' ? 'Pembayaran dikonfirmasi.' : 'Bukti ditolak. Penyewa dapat mengirim ulang sebelum tenggat.' });
};
