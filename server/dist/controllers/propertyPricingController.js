"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getTenantOverview = exports.deletePriceRule = exports.updatePriceRule = exports.addPriceRule = void 0;
const propertyDb_1 = require("../propertyDb");
const rentalBookingController_1 = require("./rentalBookingController");
const rentalRules_1 = require("../utils/rentalRules");
const ownsProperty = async (id, tenantId) => {
    const result = await propertyDb_1.pool.query('SELECT id FROM properties WHERE id=$1 AND tenant_id=$2', [id, tenantId]);
    return Boolean(result.rowCount);
};
const validRule = (rule) => {
    const value = Number(rule.adjustmentValue);
    const eventName = String(rule.eventName || '').trim();
    return eventName.length > 0 && eventName.length <= 120
        && (0, rentalRules_1.isValidIsoDate)(rule.endsOn) && (0, rentalRules_1.isValidStayRange)(rule.startsOn, nextDate(rule.endsOn)) && ['fixed', 'percent'].includes(rule.adjustmentType)
        && Number.isFinite(value) && value >= 0 && (rule.adjustmentType !== 'percent' || value <= 500);
};
const nextDate = (date) => {
    const parsed = new Date(`${date}T00:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? '' : new Date(parsed.getTime() + 86400000).toISOString().slice(0, 10);
};
const validateRoom = async (propertyId, roomId) => {
    if (!roomId)
        return true;
    const result = await propertyDb_1.pool.query('SELECT id FROM property_rooms WHERE id=$1 AND property_id=$2', [roomId, propertyId]);
    return Boolean(result.rowCount);
};
const addPriceRule = async (req, res) => {
    if (!await ownsProperty(req.params.id, req.user.id))
        return res.status(404).json({ message: 'Properti tidak ditemukan.' });
    const { roomId, startsOn, endsOn, adjustmentType, adjustmentValue, eventName } = req.body;
    if (!validRule(req.body) || !await validateRoom(req.params.id, roomId))
        return res.status(400).json({ message: 'Aturan harga atau tipe kamar tidak valid.' });
    const result = await propertyDb_1.pool.query(`INSERT INTO price_rules(property_id,room_id,starts_on,ends_on,adjustment_type,adjustment_value,event_name)
        VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id AS "_id",room_id AS "roomId",starts_on AS "startsOn",ends_on AS "endsOn",
        adjustment_type AS "adjustmentType",adjustment_value AS "adjustmentValue",event_name AS "eventName"`, [req.params.id, roomId || null, startsOn, endsOn, adjustmentType, Number(adjustmentValue), String(eventName).trim()]);
    res.status(201).json(result.rows[0]);
};
exports.addPriceRule = addPriceRule;
const updatePriceRule = async (req, res) => {
    if (!await ownsProperty(req.params.id, req.user.id))
        return res.status(404).json({ message: 'Properti tidak ditemukan.' });
    const { roomId, startsOn, endsOn, adjustmentType, adjustmentValue, eventName } = req.body;
    if (!validRule(req.body) || !await validateRoom(req.params.id, roomId))
        return res.status(400).json({ message: 'Aturan harga atau tipe kamar tidak valid.' });
    const result = await propertyDb_1.pool.query(`UPDATE price_rules SET room_id=$1,starts_on=$2,ends_on=$3,adjustment_type=$4,adjustment_value=$5,event_name=$6
        WHERE property_id=$7 AND id=$8 RETURNING id`, [roomId || null, startsOn, endsOn, adjustmentType, Number(adjustmentValue), String(eventName).trim(), req.params.id, req.params.ruleId]);
    if (!result.rowCount)
        return res.status(404).json({ message: 'Aturan harga tidak ditemukan.' });
    res.json({ message: 'Aturan harga berhasil diperbarui.' });
};
exports.updatePriceRule = updatePriceRule;
const deletePriceRule = async (req, res) => {
    const result = await propertyDb_1.pool.query(`DELETE FROM price_rules pr USING properties p WHERE pr.property_id=p.id AND p.tenant_id=$1
        AND p.id=$2 AND pr.id=$3 RETURNING pr.id`, [req.user.id, req.params.id, req.params.ruleId]);
    if (!result.rowCount)
        return res.status(404).json({ message: 'Aturan harga tidak ditemukan.' });
    res.json({ message: 'Aturan harga berhasil dihapus.' });
};
exports.deletePriceRule = deletePriceRule;
const getTenantOverview = async (req, res) => {
    await (0, rentalBookingController_1.syncRentalBookingStates)();
    const [properties, bookings, totals] = await Promise.all([
        propertyDb_1.pool.query('SELECT COUNT(*)::int AS count FROM properties WHERE tenant_id=$1 AND is_active=TRUE', [req.user.id]),
        propertyDb_1.pool.query(`SELECT b.id AS "_id",b.check_in::text AS "checkIn",b.check_out::text AS "checkOut",b.guests,b.amount,b.status,
            b.created_at AS "createdAt",p.id AS "propertyId",p.title AS "propertyTitle",r.name AS "roomName",
            u.name AS "guestName",u.email AS "guestEmail" FROM bookings b JOIN properties p ON p.id=b.property_id
            JOIN property_rooms r ON r.id=b.room_id JOIN users u ON u.id=b.user_id WHERE p.tenant_id=$1 ORDER BY b.created_at DESC LIMIT 30`, [req.user.id]),
        propertyDb_1.pool.query(`SELECT COALESCE(SUM(amount) FILTER(WHERE status IN ('confirmed','completed')),0) AS revenue,
            COUNT(*) FILTER(WHERE status IN ('waiting_for_payment','waiting_for_confirmation'))::int AS pending
            FROM bookings b JOIN properties p ON p.id=b.property_id WHERE p.tenant_id=$1`, [req.user.id])
    ]);
    res.json({ propertyCount: properties.rows[0].count, bookings: bookings.rows, revenue: Number(totals.rows[0].revenue), pending: totals.rows[0].pending });
};
exports.getTenantOverview = getTenantOverview;
