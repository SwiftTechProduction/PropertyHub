import { pool, withPropertyTransaction } from '../propertyDb';
import { validImageSource, validPropertyImages } from '../utils/propertyImages';

const ownsProperty = async (id: string, tenantId: number | string) => {
    const result = await pool.query('SELECT id FROM properties WHERE id=$1 AND tenant_id=$2', [id, tenantId]);
    return Boolean(result.rowCount);
};

const validateProperty = (body: any) => {
    const capacity = Number(body.guestCapacity);
    const price = Number(body.basePrice);
    return String(body.title || '').trim().length > 0 && String(body.title).length <= 120
        && String(body.city || '').trim().length > 0 && String(body.address || '').trim().length > 0
        && Number.isInteger(capacity) && capacity > 0 && capacity <= 9999 && Number.isFinite(price) && price >= 0
        && Boolean(String(body.description || '').trim()) && String(body.description).length <= 3000
        && (body.images?.length > 0 || Boolean(body.image)) && (!body.image || validImageSource(body.image))
        && (body.images === undefined || validPropertyImages(body.images))
        && Array.isArray(body.amenities || []);
};

const validateRoom = (room: any, defaultPrice: number) => {
    const capacity = Number(room.capacity);
    const units = Number(room.totalUnits || 1);
    const price = Number(room.basePrice ?? defaultPrice);
    return Boolean(String(room.name || '').trim()) && String(room.name).length <= 100
        && Boolean(String(room.description || '').trim()) && String(room.description).length <= 1000
        && Number.isInteger(capacity) && capacity > 0 && capacity <= 9999
        && Number.isInteger(units) && units > 0 && units <= 1000 && Number.isFinite(price) && price >= 0
        && (room.images === undefined || validPropertyImages(room.images));
};
const categoryBelongsToTenant = async (categoryId: unknown, tenantId: number | string) => {
    const result = await pool.query('SELECT id FROM property_categories WHERE id=$1 AND tenant_id=$2', [categoryId, tenantId]);
    return Boolean(result.rowCount);
};

export const createProperty = async (req, res) => {
    if (!validateProperty(req.body)) return res.status(400).json({ message: 'Data properti tidak lengkap atau tidak valid.' });
    const { title, description, city, address, categoryId, propertyType, guestCapacity, basePrice, image, amenities } = req.body;
    const images = req.body.images ?? (image ? [image] : []);
    if (!await categoryBelongsToTenant(categoryId, req.user.id)) return res.status(400).json({ message: 'Pilih kategori yang dikelola akun tenant ini.' });
    const price = Number(basePrice);
    const rooms = Array.isArray(req.body.rooms) && req.body.rooms.length ? req.body.rooms : [{ name: 'Kamar standar', description, capacity: guestCapacity, totalUnits: 1, basePrice: price }];
    if (rooms.length > 20 || rooms.some((room) => !validateRoom(room, price))) return res.status(400).json({ message: 'Daftar tipe kamar tidak valid.' });
    try {
        const propertyId = await withPropertyTransaction(async (client) => {
            const created = await client.query(`INSERT INTO properties(tenant_id,category_id,title,description,city,address,property_type,guest_capacity,base_price,image,amenities,images)
                VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb) RETURNING id`,
                [req.user.id,categoryId,title.trim(),String(description || '').trim(),city.trim(),address.trim(),propertyType || 'Homestay',Number(guestCapacity),price,images[0] || '',JSON.stringify(amenities || []),JSON.stringify(images)]);
            for (const room of rooms) await client.query(`INSERT INTO property_rooms(property_id,name,description,capacity,total_units,base_price,images)
                VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)`, [created.rows[0].id,String(room.name).trim(),String(room.description || '').slice(0,1000),Number(room.capacity),Number(room.totalUnits || 1),Number(room.basePrice ?? price),JSON.stringify(room.images || [])]);
            return created.rows[0].id;
        });
        res.status(201).json({ _id: propertyId, message: 'Properti berhasil dibuat.' });
    } catch (error) { res.status(400).json({ message: error.message || 'Properti gagal disimpan.' }); }
};

export const updateProperty = async (req, res) => {
    if (!await ownsProperty(req.params.id, req.user.id)) return res.status(404).json({ message: 'Properti tidak ditemukan.' });
    if (req.body.categoryId && !await categoryBelongsToTenant(req.body.categoryId, req.user.id)) return res.status(400).json({ message: 'Kategori bukan milik tenant ini.' });
    if (req.body.title !== undefined && (!String(req.body.title).trim() || String(req.body.title).length > 120)) return res.status(400).json({ message: 'Nama properti wajib diisi dan maksimal 120 karakter.' });
    if (req.body.description !== undefined && (!String(req.body.description).trim() || String(req.body.description).length > 3000)) return res.status(400).json({ message: 'Deskripsi wajib diisi dan maksimal 3.000 karakter.' });
    if (['city','address','propertyType'].some((key) => req.body[key] !== undefined && (!String(req.body[key]).trim() || String(req.body[key]).length > 200))) return res.status(400).json({ message: 'Lokasi atau jenis properti tidak valid.' });
    if (req.body.guestCapacity !== undefined && (!Number.isInteger(Number(req.body.guestCapacity)) || Number(req.body.guestCapacity) < 1 || Number(req.body.guestCapacity) > 9999)) return res.status(400).json({ message: 'Kapasitas tamu harus antara 1 dan 9.999.' });
    if (req.body.basePrice !== undefined && (!Number.isFinite(Number(req.body.basePrice)) || Number(req.body.basePrice) < 0)) return res.status(400).json({ message: 'Harga dasar tidak valid.' });
        if (req.body.image !== undefined && String(req.body.image).length > 7_000_000) return res.status(400).json({ message: 'Foto properti maksimal 5 MB.' });
        if (req.body.image && !validImageSource(req.body.image)) return res.status(400).json({ message: 'Foto properti harus JPG/PNG 5 MB atau URL HTTP(S).' });
    if (req.body.images !== undefined && !validPropertyImages(req.body.images)) return res.status(400).json({ message: 'Maksimal 5 foto JPG/PNG dengan total 3 MB.' });
    if (req.body.images !== undefined && req.body.images.length === 0) return res.status(400).json({ message: 'Properti memerlukan setidaknya satu foto.' });
    if (req.body.images === undefined && req.body.image === '') return res.status(400).json({ message: 'Properti memerlukan setidaknya satu foto.' });
    if (req.body.images !== undefined) req.body.image = req.body.images[0] || '';
    else if (req.body.image !== undefined) req.body.images = req.body.image ? [req.body.image] : [];
    if (req.body.isActive !== undefined && typeof req.body.isActive !== 'boolean') return res.status(400).json({ message: 'Status listing tidak valid.' });
    if (req.body.amenities !== undefined && (!Array.isArray(req.body.amenities) || req.body.amenities.some((item) => typeof item !== 'string' || item.length > 80))) return res.status(400).json({ message: 'Daftar fasilitas tidak valid.' });
    const columns = { title: 'title', description: 'description', city: 'city', address: 'address', categoryId: 'category_id', propertyType: 'property_type', guestCapacity: 'guest_capacity', basePrice: 'base_price', image: 'image', images: 'images', amenities: 'amenities', isActive: 'is_active' };
    const values: unknown[] = [];
    const updates = Object.entries(columns).filter(([key]) => Object.hasOwn(req.body, key)).map(([key, column]) => { const json = key === 'amenities' || key === 'images'; values.push(json ? JSON.stringify(req.body[key]) : req.body[key]); return `${column}=$${values.length}${json ? '::jsonb' : ''}`; });
    if (!updates.length) return res.status(400).json({ message: 'Tidak ada perubahan untuk disimpan.' });
    values.push(req.params.id, req.user.id);
    await pool.query(`UPDATE properties SET ${updates.join(',')},updated_at=NOW() WHERE id=$${values.length - 1} AND tenant_id=$${values.length}`, values);
    res.json({ message: 'Properti berhasil diperbarui.' });
};

export const addPropertyRoom = async (req, res) => {
    if (!await ownsProperty(req.params.id, req.user.id)) return res.status(404).json({ message: 'Properti tidak ditemukan.' });
    if (!validateRoom(req.body, Number(req.body.basePrice))) return res.status(400).json({ message: 'Data tipe kamar tidak valid.' });
    const result = await pool.query(`INSERT INTO property_rooms(property_id,name,description,capacity,total_units,base_price,images)
        VALUES($1,$2,$3,$4,$5,$6,$7::jsonb) RETURNING id AS "_id",name,description,capacity,total_units AS "totalUnits",base_price AS "basePrice",images`,
        [req.params.id,String(req.body.name).trim(),String(req.body.description || '').slice(0,1000),Number(req.body.capacity),Number(req.body.totalUnits || 1),Number(req.body.basePrice),JSON.stringify(req.body.images || [])]);
    res.status(201).json(result.rows[0]);
};
