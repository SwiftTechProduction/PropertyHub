"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deletePriceRule = exports.updatePriceRule = exports.addPriceRule = void 0;
const propertyDb_1 = require("../propertyDb");
const rentalRules_1 = require("../utils/rentalRules");
const ownsProperty = async (id, tenantId) => {
    const result = await propertyDb_1.pool.query('SELECT id FROM properties WHERE id=$1 AND tenant_id=$2', [id, tenantId]);
    return Boolean(result.rowCount);
};
const validRule = (rule) => {
    const value = Number(rule.adjustmentValue);
    const eventName = String(rule.eventName || '').trim();
    if (!eventName || eventName.length > 120)
        return false;
    if (!(0, rentalRules_1.isValidIsoDate)(rule.endsOn))
        return false;
    if (!(0, rentalRules_1.isValidStayRange)(rule.startsOn, nextDate(rule.endsOn)))
        return false;
    if (rule.adjustmentType !== 'fixed' && rule.adjustmentType !== 'percent')
        return false;
    if (!Number.isFinite(value) || value < 0)
        return false;
    if (rule.adjustmentType === 'percent' && value > 500)
        return false;
    return true;
};
const nextDate = (date) => {
    const parsed = new Date(`${date}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()))
        return '';
    return new Date(parsed.getTime() + 86400000).toISOString().slice(0, 10);
};
const validateRoom = async (propertyId, roomId) => {
    if (!roomId)
        return true;
    const result = await propertyDb_1.pool.query('SELECT id FROM property_rooms WHERE id=$1 AND property_id=$2', [roomId, propertyId]);
    return Boolean(result.rowCount);
};
const addPriceRule = async (req, res) => {
    const propertyId = req.params.id;
    const tenantId = req.user.id;
    if (!await ownsProperty(propertyId, tenantId)) {
        return res.status(404).json({ message: 'Properti tidak ditemukan.' });
    }
    const { roomId, startsOn, endsOn, adjustmentType, adjustmentValue, eventName } = req.body;
    if (!validRule(req.body)) {
        return res.status(400).json({ message: 'Aturan harga atau tipe kamar tidak valid.' });
    }
    if (!await validateRoom(propertyId, roomId)) {
        return res.status(400).json({ message: 'Aturan harga atau tipe kamar tidak valid.' });
    }
    const result = await propertyDb_1.pool.query(`INSERT INTO price_rules(property_id,room_id,starts_on,ends_on,adjustment_type,adjustment_value,event_name)
        VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id AS "_id",room_id AS "roomId",starts_on AS "startsOn",ends_on AS "endsOn",
        adjustment_type AS "adjustmentType",adjustment_value AS "adjustmentValue",event_name AS "eventName"`, [propertyId, roomId || null, startsOn, endsOn, adjustmentType, Number(adjustmentValue), String(eventName).trim()]);
    res.status(201).json(result.rows[0]);
};
exports.addPriceRule = addPriceRule;
const updatePriceRule = async (req, res) => {
    const propertyId = req.params.id;
    const tenantId = req.user.id;
    if (!await ownsProperty(propertyId, tenantId)) {
        return res.status(404).json({ message: 'Properti tidak ditemukan.' });
    }
    const { roomId, startsOn, endsOn, adjustmentType, adjustmentValue, eventName } = req.body;
    if (!validRule(req.body)) {
        return res.status(400).json({ message: 'Aturan harga atau tipe kamar tidak valid.' });
    }
    if (!await validateRoom(propertyId, roomId)) {
        return res.status(400).json({ message: 'Aturan harga atau tipe kamar tidak valid.' });
    }
    const result = await propertyDb_1.pool.query(`UPDATE price_rules SET room_id=$1,starts_on=$2,ends_on=$3,adjustment_type=$4,adjustment_value=$5,event_name=$6
        WHERE property_id=$7 AND id=$8 RETURNING id`, [roomId || null, startsOn, endsOn, adjustmentType, Number(adjustmentValue), String(eventName).trim(), propertyId, req.params.ruleId]);
    if (!result.rowCount) {
        return res.status(404).json({ message: 'Aturan harga tidak ditemukan.' });
    }
    res.json({ message: 'Aturan harga berhasil diperbarui.' });
};
exports.updatePriceRule = updatePriceRule;
const deletePriceRule = async (req, res) => {
    const result = await propertyDb_1.pool.query(`DELETE FROM price_rules pr USING properties p WHERE pr.property_id=p.id AND p.tenant_id=$1
        AND p.id=$2 AND pr.id=$3 RETURNING pr.id`, [req.user.id, req.params.id, req.params.ruleId]);
    if (!result.rowCount) {
        return res.status(404).json({ message: 'Aturan harga tidak ditemukan.' });
    }
    res.json({ message: 'Aturan harga berhasil dihapus.' });
};
exports.deletePriceRule = deletePriceRule;
