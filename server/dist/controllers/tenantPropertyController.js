"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setRoomAvailability = exports.getRoomAvailability = exports.deleteTenantRoom = exports.updateTenantRoom = exports.deleteTenantProperty = exports.listTenantProperties = void 0;
const propertyDb_1 = require("../propertyDb");
const rentalRules_1 = require("../utils/rentalRules");
const propertyImages_1 = require("../utils/propertyImages");
const propertySummary = `p.id AS "_id",p.title,p.description,p.city,p.address,p.category_id AS "categoryId",
    (SELECT name FROM property_categories c WHERE c.id=p.category_id) AS category,
    p.property_type AS "propertyType",p.guest_capacity AS "guestCapacity",p.base_price AS "basePrice",
    p.image,p.images,p.amenities,p.is_active AS "isActive"`;
const listTenantProperties = async (req, res) => {
    const result = await propertyDb_1.pool.query(`SELECT ${propertySummary},
        COALESCE((SELECT json_agg(json_build_object('_id',r.id,'name',r.name,'description',r.description,
        'capacity',r.capacity,'totalUnits',r.total_units,'basePrice',r.base_price,'images',r.images) ORDER BY r.base_price)
        FROM property_rooms r WHERE r.property_id=p.id),'[]'::json) AS rooms,
        COALESCE((SELECT json_agg(json_build_object('_id',pr.id,'roomId',pr.room_id,'startsOn',pr.starts_on,'endsOn',pr.ends_on,
        'adjustmentType',pr.adjustment_type,'adjustmentValue',pr.adjustment_value,'eventName',pr.event_name) ORDER BY pr.starts_on)
        FROM price_rules pr WHERE pr.property_id=p.id),'[]'::json) AS "priceRules"
        FROM properties p WHERE p.tenant_id=$1 ORDER BY p.created_at DESC`, [req.user.id]);
    res.json(result.rows);
};
exports.listTenantProperties = listTenantProperties;
const deleteTenantProperty = async (req, res) => {
    const owned = await propertyDb_1.pool.query('SELECT id FROM properties WHERE id=$1 AND tenant_id=$2', [req.params.id, req.user.id]);
    if (!owned.rowCount)
        return res.status(404).json({ message: 'Properti tidak ditemukan.' });
    const result = await propertyDb_1.pool.query('DELETE FROM properties WHERE id=$1 AND tenant_id=$2 RETURNING id', [req.params.id, req.user.id]);
    if (!result.rowCount)
        return res.status(404).json({ message: 'Properti tidak ditemukan.' });
    res.json({ message: 'Properti berhasil dihapus.' });
};
exports.deleteTenantProperty = deleteTenantProperty;
const updateTenantRoom = async (req, res) => {
    const { name, description, capacity, totalUnits, basePrice } = req.body;
    const roomName = String(name || '').trim();
    const roomCapacity = Number(capacity);
    const units = Number(totalUnits);
    const price = Number(basePrice);
    const roomDescription = String(description || '');
    if (req.body.images !== undefined && !(0, propertyImages_1.validPropertyImages)(req.body.images)) {
        return res.status(400).json({ message: 'Maksimal 5 foto JPG/PNG dengan total 3 MB.' });
    }
    if (!roomName || !roomDescription.trim() || roomDescription.length > 1000) {
        return res.status(400).json({ message: 'Nama, deskripsi, kapasitas, jumlah unit, dan harga kamar wajib valid.' });
    }
    if (!Number.isInteger(roomCapacity) || roomCapacity < 1 || roomCapacity > 9999) {
        return res.status(400).json({ message: 'Nama, deskripsi, kapasitas, jumlah unit, dan harga kamar wajib valid.' });
    }
    if (!Number.isInteger(units) || units < 1) {
        return res.status(400).json({ message: 'Nama, deskripsi, kapasitas, jumlah unit, dan harga kamar wajib valid.' });
    }
    if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({ message: 'Nama, deskripsi, kapasitas, jumlah unit, dan harga kamar wajib valid.' });
    }
    try {
        const result = await propertyDb_1.pool.query(`UPDATE property_rooms r SET name=$1,description=$2,capacity=$3,total_units=$4,base_price=$5,images=COALESCE($6::jsonb,r.images)
            FROM properties p WHERE r.property_id=p.id AND p.tenant_id=$7 AND p.id=$8 AND r.id=$9 RETURNING r.id`, [roomName, String(description).trim(), roomCapacity, units, price, req.body.images === undefined ? null : JSON.stringify(req.body.images), req.user.id, req.params.id, req.params.roomId]);
        if (!result.rowCount)
            return res.status(404).json({ message: 'Tipe kamar tidak ditemukan.' });
        res.json({ message: 'Tipe kamar berhasil diperbarui.' });
    }
    catch {
        res.status(500).json({ message: 'Tipe kamar gagal diperbarui.' });
    }
};
exports.updateTenantRoom = updateTenantRoom;
const deleteTenantRoom = async (req, res) => {
    const owned = await propertyDb_1.pool.query(`SELECT r.id FROM property_rooms r JOIN properties p ON p.id=r.property_id
        WHERE r.id=$1 AND p.id=$2 AND p.tenant_id=$3`, [req.params.roomId, req.params.id, req.user.id]);
    if (!owned.rowCount)
        return res.status(404).json({ message: 'Tipe kamar tidak ditemukan.' });
    const result = await propertyDb_1.pool.query(`DELETE FROM property_rooms r USING properties p
        WHERE r.property_id=p.id AND p.tenant_id=$1 AND p.id=$2 AND r.id=$3 RETURNING r.id`, [req.user.id, req.params.id, req.params.roomId]);
    if (!result.rowCount)
        return res.status(404).json({ message: 'Tipe kamar tidak ditemukan.' });
    res.json({ message: 'Tipe kamar berhasil dihapus.' });
};
exports.deleteTenantRoom = deleteTenantRoom;
const getRoomAvailability = async (req, res) => {
    const date = String(req.query.date || '');
    if (!(0, rentalRules_1.isValidIsoDate)(date)) {
        return res.status(400).json({ message: 'Tanggal tidak valid.' });
    }
    const result = await propertyDb_1.pool.query(`SELECT r.total_units AS "totalUnits",COALESCE(ra.is_available,TRUE) AS "isAvailable",
        CASE WHEN COALESCE(ra.is_available,TRUE) THEN r.total_units ELSE 0 END AS "availableUnits"
        FROM property_rooms r JOIN properties p ON p.id=r.property_id
        LEFT JOIN room_availability ra ON ra.room_id=r.id AND ra.stay_date=$4
        WHERE r.id=$1 AND p.id=$2 AND p.tenant_id=$3`, [req.params.roomId, req.params.id, req.user.id, date]);
    if (!result.rowCount) {
        return res.status(404).json({ message: 'Tipe kamar tidak ditemukan.' });
    }
    res.json({ date, ...result.rows[0] });
};
exports.getRoomAvailability = getRoomAvailability;
const setRoomAvailability = async (req, res) => {
    const { date } = req.body;
    let status = req.body.status;
    if (status === undefined && typeof req.body.isAvailable === 'boolean') {
        status = req.body.isAvailable ? 'available' : 'closed';
    }
    if (!(0, rentalRules_1.isValidIsoDate)(date) || (status !== 'available' && status !== 'closed')) {
        return res.status(400).json({ message: 'Tanggal dan status ketersediaan tidak valid.' });
    }
    try {
        const outcome = await (0, propertyDb_1.withPropertyTransaction)(async (client) => {
            const room = await client.query(`SELECT r.id,r.total_units FROM property_rooms r JOIN properties p ON p.id=r.property_id
                WHERE r.id=$1 AND p.id=$2 AND p.tenant_id=$3 FOR UPDATE OF r`, [req.params.roomId, req.params.id, req.user.id]);
            if (!room.rowCount)
                return { code: 404, message: 'Tipe kamar tidak ditemukan.' };
            const isAvailable = status !== 'closed';
            await client.query(`INSERT INTO room_availability (room_id,stay_date,is_available) VALUES ($1,$2,$3)
                ON CONFLICT (room_id,stay_date) DO UPDATE SET is_available=EXCLUDED.is_available`, [req.params.roomId, date, isAvailable]);
            return { code: 200, date, isAvailable, status, availableUnits: isAvailable ? Number(room.rows[0].total_units) : 0 };
        });
        if (outcome.code !== 200)
            return res.status(outcome.code).json({ message: outcome.message });
        res.json(outcome);
    }
    catch {
        res.status(500).json({ message: 'Ketersediaan gagal diperbarui.' });
    }
};
exports.setRoomAvailability = setRoomAvailability;
