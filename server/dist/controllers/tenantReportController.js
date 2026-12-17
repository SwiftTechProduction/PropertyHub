"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPropertyAvailabilityReport = void 0;
const propertyDb_1 = require("../propertyDb");
const rentalRules_1 = require("../utils/rentalRules");
const roomInventory_1 = require("../utils/roomInventory");
const validDate = (value) => (0, rentalRules_1.isValidIsoDate)(value);
const getPropertyAvailabilityReport = async (req, res) => {
    const from = String(req.query.from || new Date().toISOString().slice(0, 10));
    const to = String(req.query.to || from);
    if (!validDate(from) || !validDate(to) || from > to || Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`) > 93 * 86400000)
        return res.status(400).json({ message: 'Pilih rentang kalender maksimal 94 hari.' });
    const result = await propertyDb_1.pool.query(`SELECT r.id AS "roomId",r.name AS "roomName",p.id AS "propertyId",p.title AS "propertyTitle",
        dates.stay_date::date::text AS date,COALESCE(ra.is_available,TRUE) AS "tenantAvailable",
        r.total_units AS "totalUnits",
        CASE WHEN COALESCE(ra.is_available,TRUE) THEN ${(0, roomInventory_1.availableUnitsSql)('r')} ELSE 0 END AS "availableUnits"
        FROM properties p JOIN property_rooms r ON r.property_id=p.id CROSS JOIN generate_series($2::date,$3::date,INTERVAL '1 day') dates(stay_date)
        LEFT JOIN room_availability ra ON ra.room_id=r.id AND ra.stay_date=dates.stay_date::date
        WHERE p.tenant_id=$1 AND ($4::bigint IS NULL OR p.id=$4) ORDER BY p.title,r.name,dates.stay_date`, [req.user.id, from, to, req.query.propertyId ? Number(req.query.propertyId) : null]);
    res.json(result.rows);
};
exports.getPropertyAvailabilityReport = getPropertyAvailabilityReport;
