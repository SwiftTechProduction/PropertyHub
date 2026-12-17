"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.addPropertyRoom = exports.updateProperty = exports.createProperty = void 0;
const propertyDb_1 = require("../propertyDb");
const propertyImages_1 = require("../utils/propertyImages");
const ownsProperty = async (id, tenantId) => {
    const result = await propertyDb_1.pool.query('SELECT id FROM properties WHERE id=$1 AND tenant_id=$2', [id, tenantId]);
    return Boolean(result.rowCount);
};
const validateProperty = (body) => {
    const title = String(body.title || '');
    const city = String(body.city || '').trim();
    const address = String(body.address || '').trim();
    const description = String(body.description || '');
    const capacity = Number(body.guestCapacity);
    const price = Number(body.basePrice);
    if (!title.trim() || title.length > 120)
        return false;
    if (!city || !address)
        return false;
    if (!description.trim() || description.length > 3000)
        return false;
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 9999)
        return false;
    if (!Number.isFinite(price) || price < 0)
        return false;
    if (!body.images?.length && !body.image)
        return false;
    if (body.image && !(0, propertyImages_1.validImageSource)(body.image))
        return false;
    if (body.images !== undefined && !(0, propertyImages_1.validPropertyImages)(body.images))
        return false;
    if (!Array.isArray(body.amenities || []))
        return false;
    return true;
};
const validateRoom = (room, defaultPrice) => {
    const name = String(room.name || '');
    const description = String(room.description || '');
    const capacity = Number(room.capacity);
    const units = Number(room.totalUnits || 1);
    const price = Number(room.basePrice ?? defaultPrice);
    if (!name.trim() || name.length > 100)
        return false;
    if (!description.trim() || description.length > 1000)
        return false;
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 9999)
        return false;
    if (!Number.isInteger(units) || units < 1 || units > 1000)
        return false;
    if (!Number.isFinite(price) || price < 0)
        return false;
    if (room.images !== undefined && !(0, propertyImages_1.validPropertyImages)(room.images))
        return false;
    return true;
};
const categoryBelongsToTenant = async (categoryId, tenantId) => {
    const result = await propertyDb_1.pool.query('SELECT id FROM property_categories WHERE id=$1 AND tenant_id=$2', [categoryId, tenantId]);
    return Boolean(result.rowCount);
};
const createProperty = async (req, res) => {
    if (!validateProperty(req.body)) {
        return res.status(400).json({ message: 'Data properti tidak lengkap atau tidak valid.' });
    }
    const { title, description, city, address, categoryId, propertyType, guestCapacity, basePrice, image, amenities } = req.body;
    const images = req.body.images ?? (image ? [image] : []);
    if (!await categoryBelongsToTenant(categoryId, req.user.id)) {
        return res.status(400).json({ message: 'Pilih kategori yang dikelola akun tenant ini.' });
    }
    const price = Number(basePrice);
    let rooms = req.body.rooms;
    if (!Array.isArray(rooms) || rooms.length === 0) {
        rooms = [{ name: 'Kamar standar', description, capacity: guestCapacity, totalUnits: 1, basePrice: price }];
    }
    if (rooms.length > 20) {
        return res.status(400).json({ message: 'Daftar tipe kamar tidak valid.' });
    }
    for (const room of rooms) {
        if (!validateRoom(room, price)) {
            return res.status(400).json({ message: 'Daftar tipe kamar tidak valid.' });
        }
    }
    try {
        const propertyId = await (0, propertyDb_1.withPropertyTransaction)(async (client) => {
            const created = await client.query(`INSERT INTO properties(tenant_id,category_id,title,description,city,address,property_type,guest_capacity,base_price,image,amenities,images)
                VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb) RETURNING id`, [
                req.user.id, categoryId, title.trim(), String(description || '').trim(), city.trim(), address.trim(),
                propertyType || 'Homestay', Number(guestCapacity), price, images[0] || '',
                JSON.stringify(amenities || []), JSON.stringify(images)
            ]);
            for (const room of rooms) {
                await client.query(`INSERT INTO property_rooms(property_id,name,description,capacity,total_units,base_price,images)
                    VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)`, [
                    created.rows[0].id, String(room.name).trim(), String(room.description || '').slice(0, 1000),
                    Number(room.capacity), Number(room.totalUnits || 1), Number(room.basePrice ?? price),
                    JSON.stringify(room.images || [])
                ]);
            }
            return created.rows[0].id;
        });
        res.status(201).json({ _id: propertyId, message: 'Properti berhasil dibuat.' });
    }
    catch (error) {
        res.status(400).json({ message: error.message || 'Properti gagal disimpan.' });
    }
};
exports.createProperty = createProperty;
const updateProperty = async (req, res) => {
    if (!await ownsProperty(req.params.id, req.user.id)) {
        return res.status(404).json({ message: 'Properti tidak ditemukan.' });
    }
    if (req.body.categoryId && !await categoryBelongsToTenant(req.body.categoryId, req.user.id)) {
        return res.status(400).json({ message: 'Kategori bukan milik tenant ini.' });
    }
    if (req.body.title !== undefined && (!String(req.body.title).trim() || String(req.body.title).length > 120)) {
        return res.status(400).json({ message: 'Nama properti wajib diisi dan maksimal 120 karakter.' });
    }
    if (req.body.description !== undefined && (!String(req.body.description).trim() || String(req.body.description).length > 3000)) {
        return res.status(400).json({ message: 'Deskripsi wajib diisi dan maksimal 3.000 karakter.' });
    }
    const locationFields = ['city', 'address', 'propertyType'];
    for (const field of locationFields) {
        const value = req.body[field];
        if (value !== undefined && (!String(value).trim() || String(value).length > 200)) {
            return res.status(400).json({ message: 'Lokasi atau jenis properti tidak valid.' });
        }
    }
    if (req.body.guestCapacity !== undefined) {
        const capacity = Number(req.body.guestCapacity);
        if (!Number.isInteger(capacity) || capacity < 1 || capacity > 9999) {
            return res.status(400).json({ message: 'Kapasitas tamu harus antara 1 dan 9.999.' });
        }
    }
    if (req.body.basePrice !== undefined) {
        const price = Number(req.body.basePrice);
        if (!Number.isFinite(price) || price < 0) {
            return res.status(400).json({ message: 'Harga dasar tidak valid.' });
        }
    }
    if (req.body.image !== undefined && String(req.body.image).length > 7_000_000) {
        return res.status(400).json({ message: 'Foto properti maksimal 5 MB.' });
    }
    if (req.body.image && !(0, propertyImages_1.validImageSource)(req.body.image)) {
        return res.status(400).json({ message: 'Foto properti harus JPG/PNG 5 MB atau URL HTTP(S).' });
    }
    if (req.body.images !== undefined && !(0, propertyImages_1.validPropertyImages)(req.body.images)) {
        return res.status(400).json({ message: 'Maksimal 5 foto JPG/PNG dengan total 3 MB.' });
    }
    if (req.body.images !== undefined && req.body.images.length === 0) {
        return res.status(400).json({ message: 'Properti memerlukan setidaknya satu foto.' });
    }
    if (req.body.images === undefined && req.body.image === '') {
        return res.status(400).json({ message: 'Properti memerlukan setidaknya satu foto.' });
    }
    if (req.body.images !== undefined) {
        req.body.image = req.body.images[0] || '';
    }
    else if (req.body.image !== undefined) {
        req.body.images = req.body.image ? [req.body.image] : [];
    }
    if (req.body.isActive !== undefined && typeof req.body.isActive !== 'boolean') {
        return res.status(400).json({ message: 'Status listing tidak valid.' });
    }
    if (req.body.amenities !== undefined) {
        if (!Array.isArray(req.body.amenities)) {
            return res.status(400).json({ message: 'Daftar fasilitas tidak valid.' });
        }
        for (const amenity of req.body.amenities) {
            if (typeof amenity !== 'string' || amenity.length > 80) {
                return res.status(400).json({ message: 'Daftar fasilitas tidak valid.' });
            }
        }
    }
    const columns = {
        title: 'title',
        description: 'description',
        city: 'city',
        address: 'address',
        categoryId: 'category_id',
        propertyType: 'property_type',
        guestCapacity: 'guest_capacity',
        basePrice: 'base_price',
        image: 'image',
        images: 'images',
        amenities: 'amenities',
        isActive: 'is_active'
    };
    const values = [];
    const updates = [];
    for (const [field, column] of Object.entries(columns)) {
        if (!Object.hasOwn(req.body, field))
            continue;
        const value = req.body[field];
        const isJson = field === 'amenities' || field === 'images';
        values.push(isJson ? JSON.stringify(value) : value);
        let update = `${column}=$${values.length}`;
        if (isJson)
            update += '::jsonb';
        updates.push(update);
    }
    if (updates.length === 0) {
        return res.status(400).json({ message: 'Tidak ada perubahan untuk disimpan.' });
    }
    values.push(req.params.id, req.user.id);
    const propertyIdPosition = values.length - 1;
    const tenantIdPosition = values.length;
    await propertyDb_1.pool.query(`UPDATE properties SET ${updates.join(',')},updated_at=NOW()
        WHERE id=$${propertyIdPosition} AND tenant_id=$${tenantIdPosition}`, values);
    res.json({ message: 'Properti berhasil diperbarui.' });
};
exports.updateProperty = updateProperty;
const addPropertyRoom = async (req, res) => {
    if (!await ownsProperty(req.params.id, req.user.id)) {
        return res.status(404).json({ message: 'Properti tidak ditemukan.' });
    }
    if (!validateRoom(req.body, Number(req.body.basePrice))) {
        return res.status(400).json({ message: 'Data tipe kamar tidak valid.' });
    }
    const result = await propertyDb_1.pool.query(`INSERT INTO property_rooms(property_id,name,description,capacity,total_units,base_price,images)
        VALUES($1,$2,$3,$4,$5,$6,$7::jsonb) RETURNING id AS "_id",name,description,capacity,total_units AS "totalUnits",base_price AS "basePrice",images`, [req.params.id, String(req.body.name).trim(), String(req.body.description || '').slice(0, 1000), Number(req.body.capacity), Number(req.body.totalUnits || 1), Number(req.body.basePrice), JSON.stringify(req.body.images || [])]);
    res.status(201).json(result.rows[0]);
};
exports.addPropertyRoom = addPropertyRoom;
