import { pool } from '../propertyDb';
import { syncRentalBookingStates } from './rentalBookingController';
import { isValidIsoDate, isValidStayRange } from '../utils/rentalRules';
import { indonesiaToday, nightlyPriceSql } from '../utils/indonesiaHolidays';
import { availableUnitsSql, openRoomSql } from '../utils/roomInventory';

const fields = `p.id AS "_id", p.tenant_id AS "tenantId", p.title, p.description, p.city, p.address,
    p.property_type AS "propertyType", p.category_id AS "categoryId",
    (SELECT name FROM property_categories c WHERE c.id = p.category_id) AS category,
    p.guest_capacity AS "guestCapacity", p.base_price AS "basePrice", p.image, p.amenities,
    p.is_active AS "isActive", u.name AS "tenantName",
    COALESCE((SELECT AVG(v.rating)::numeric(3,1) FROM property_reviews v WHERE v.property_id=p.id),0) AS rating,
    COALESCE((SELECT COUNT(*)::int FROM property_reviews v WHERE v.property_id=p.id),0) AS "reviewCount"`;

const dateRange = (start: unknown, end: unknown) => {
    const checkIn = String(start || '');
    const checkOut = String(end || '');
    if (!checkIn && !checkOut) return { checkIn: null, checkOut: null };
    if (!isValidStayRange(checkIn, checkOut)) throw new Error('Rentang tanggal tidak valid.');
    return { checkIn, checkOut };
};

const catalogCte = `WITH room_quotes AS (
    SELECT r.id, r.property_id, r.base_price,
        CASE WHEN $3::date IS NULL THEN r.base_price ELSE (
            SELECT AVG(${nightlyPriceSql('r.base_price', 'rule', 'dates.stay_date')})
            FROM generate_series($3::date, $4::date - 1, interval '1 day') AS dates(stay_date)
            LEFT JOIN LATERAL (
                SELECT adjustment_type, adjustment_value FROM price_rules pr
                WHERE pr.property_id=r.property_id AND (pr.room_id=r.id OR pr.room_id IS NULL)
                  AND pr.starts_on <= dates.stay_date::date AND pr.ends_on >= dates.stay_date::date
                ORDER BY (pr.room_id IS NOT NULL) DESC, pr.created_at DESC LIMIT 1
            ) rule ON TRUE
        ) END AS nightly_price,
        COALESCE((SELECT BOOL_AND(${openRoomSql('r', 'dates.stay_date')} AND ${availableUnitsSql('r', 'dates.stay_date')} > 0)
            FROM generate_series($3::date,$4::date-1,interval '1 day') dates(stay_date)),TRUE) AS is_available
    FROM property_rooms r WHERE r.capacity >= $2
), property_quotes AS (
    SELECT property_id, MIN(nightly_price) FILTER (WHERE is_available) AS lowest_price,
        BOOL_OR(is_available) AS is_available
    FROM room_quotes GROUP BY property_id
)`;

const filterClause = `p.is_active=TRUE AND q.is_available AND ($1='' OR p.city ILIKE '%'||$1||'%')
    AND ($5::bigint IS NULL OR p.category_id=$5)
    AND ($6='' OR p.title ILIKE '%'||$6||'%')
    AND q.lowest_price BETWEEN $7 AND $8`;

export const getProperties = async (req, res) => {
    try {
        await syncRentalBookingStates();
        const { checkIn, checkOut } = dateRange(req.query.checkIn, req.query.checkOut);
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const pageSize = Math.min(24, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 9));
        const values = [String(req.query.city || '').trim(), Math.max(1, Number(req.query.guests) || 1), checkIn, checkOut, req.query.categoryId ? Number(req.query.categoryId) : null, String(req.query.search || '').trim(), Math.max(0, Number(req.query.minPrice) || 0), Math.max(0, Number(req.query.maxPrice) || 999999999), pageSize, (page - 1) * pageSize];
        const order = sortExpression(String(req.query.sort || 'price_asc'));
        const totalResult = await pool.query(`${catalogCte} SELECT COUNT(*)::int AS total FROM properties p JOIN property_quotes q ON q.property_id=p.id WHERE ${filterClause}`, values.slice(0, 8));
        const items = await pool.query(`${catalogCte} SELECT ${fields}, q.lowest_price AS "startingPrice", q.is_available AS "isAvailable" FROM properties p JOIN users u ON u.id=p.tenant_id JOIN property_quotes q ON q.property_id=p.id WHERE ${filterClause} ORDER BY ${order} LIMIT $9 OFFSET $10`, values);
        res.json({ items: items.rows, total: totalResult.rows[0].total, page, pageSize, pageCount: Math.ceil(totalResult.rows[0].total / pageSize) });
    } catch (error) {
        res.status(400).json({ message: error.message || 'Pencarian properti gagal.' });
    }
};

const sortExpression = (sort: string) => ({
    price_asc: 'q.lowest_price ASC, p.title ASC', price_desc: 'q.lowest_price DESC, p.title ASC',
    name_asc: 'p.title ASC', name_desc: 'p.title DESC'
}[sort] || 'q.lowest_price ASC, p.title ASC');

export const getPropertyById = async (req, res) => {
    try {
        await syncRentalBookingStates();
        const { checkIn, checkOut } = dateRange(req.query.checkIn, req.query.checkOut);
        const property = await pool.query(`SELECT ${fields}, p.images FROM properties p JOIN users u ON u.id=p.tenant_id WHERE p.id=$1 AND p.is_active=TRUE`, [req.params.id]);
        if (!property.rowCount) return res.status(404).json({ message: 'Properti tidak ditemukan.' });
        const [rooms, rules, reviews] = await Promise.all([
            pool.query(`SELECT r.id AS "_id",r.name,r.description,r.capacity,r.total_units AS "totalUnits",r.base_price AS "basePrice",r.images,
                CASE WHEN $2::date IS NULL THEN NULL ELSE (
                    SELECT SUM(${nightlyPriceSql('r.base_price', 'rule', 'dates.stay_date')})
                    FROM generate_series($2::date,$3::date-1,interval '1 day') AS dates(stay_date)
                    LEFT JOIN LATERAL (SELECT adjustment_type,adjustment_value FROM price_rules pr
                        WHERE pr.property_id=r.property_id AND (pr.room_id=r.id OR pr.room_id IS NULL)
                        AND pr.starts_on<=dates.stay_date::date AND pr.ends_on>=dates.stay_date::date
                        ORDER BY (pr.room_id IS NOT NULL) DESC,pr.created_at DESC LIMIT 1) rule ON TRUE
                ) END AS "totalPrice",
                COALESCE((SELECT MIN(CASE WHEN ${openRoomSql('r', 'dates.stay_date')} THEN ${availableUnitsSql('r', 'dates.stay_date')} ELSE 0 END)
                    FROM generate_series($2::date,$3::date-1,interval '1 day') dates(stay_date)),r.total_units)::int AS "availableUnits",
                COALESCE((SELECT BOOL_AND(${openRoomSql('r', 'dates.stay_date')} AND ${availableUnitsSql('r', 'dates.stay_date')} > 0)
                    FROM generate_series($2::date,$3::date-1,interval '1 day') dates(stay_date)),TRUE) AS "isAvailable"
                FROM property_rooms r WHERE r.property_id=$1 ORDER BY r.base_price`, [req.params.id, checkIn, checkOut]),
            pool.query(`SELECT id AS "_id",room_id AS "roomId",starts_on::text AS "startsOn",ends_on::text AS "endsOn",adjustment_type AS "adjustmentType",adjustment_value AS "adjustmentValue"
                FROM price_rules WHERE property_id=$1 ORDER BY (room_id IS NOT NULL) DESC,created_at DESC`, [req.params.id]),
            pool.query(`SELECT v.rating,v.comment,v.tenant_reply AS "tenantReply",v.created_at AS "createdAt",u.name AS "userName"
                FROM property_reviews v JOIN users u ON u.id=v.user_id WHERE v.property_id=$1 ORDER BY v.created_at DESC LIMIT 12`, [req.params.id])
        ]);
        res.json({ ...property.rows[0], rooms: rooms.rows, priceRules: rules.rows, reviews: reviews.rows });
    } catch (error) { res.status(400).json({ message: error.message || 'Detail properti gagal dimuat.' }); }
};

export const getPropertyCalendar = async (req, res) => {
    try {
        await syncRentalBookingStates();
        const month = String(req.query.month || indonesiaToday().slice(0, 7));
        if (!/^\d{4}-\d{2}$/.test(month) || !isValidIsoDate(`${month}-01`)) return res.status(400).json({ message: 'Bulan kalender tidak valid.' });
        const days = await pool.query(`SELECT dates.stay_date::date::text AS date, MIN(${nightlyPriceSql('r.base_price', 'rule', 'dates.stay_date')})
            FILTER (WHERE ${availableUnitsSql('r', 'dates.stay_date')} > 0 AND COALESCE(ra.is_available,TRUE)) AS price,
            COALESCE(BOOL_OR(${availableUnitsSql('r', 'dates.stay_date')} > 0 AND COALESCE(ra.is_available,TRUE)),FALSE) AS "isAvailable",
            COALESCE(SUM(CASE WHEN COALESCE(ra.is_available,TRUE) THEN ${availableUnitsSql('r', 'dates.stay_date')} ELSE 0 END),0)::int AS "availableUnits"
            FROM generate_series(($1||'-01')::date, (($1||'-01')::date + INTERVAL '1 month - 1 day')::date, INTERVAL '1 day') AS dates(stay_date)
            LEFT JOIN property_rooms r ON r.property_id=$2 AND r.capacity >= $3
            LEFT JOIN room_availability ra ON ra.room_id=r.id AND ra.stay_date=dates.stay_date::date
            LEFT JOIN LATERAL (SELECT adjustment_type,adjustment_value FROM price_rules pr WHERE pr.property_id=r.property_id
                AND (pr.room_id=r.id OR pr.room_id IS NULL) AND pr.starts_on<=dates.stay_date::date AND pr.ends_on>=dates.stay_date::date
                ORDER BY (pr.room_id IS NOT NULL) DESC,pr.created_at DESC LIMIT 1) rule ON TRUE
            GROUP BY dates.stay_date ORDER BY dates.stay_date`,
            [month, req.params.id, Math.max(1, Number(req.query.guests) || 1)]);
        res.json(days.rows);
    } catch (error) { res.status(400).json({ message: error.message || 'Kalender gagal dimuat.' }); }
};
