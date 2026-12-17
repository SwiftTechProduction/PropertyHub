"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteCategory = exports.updateCategory = exports.createCategory = exports.listMyCategories = exports.listCategories = void 0;
const propertyDb_1 = require("../propertyDb");
const slugify = (value) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const normalizeName = (value) => String(value || '').trim().replace(/\s+/g, ' ');
const suggestedNames = ['Hotel', 'Villa', 'Apartemen', 'Homestay', 'Guest house', 'Resort', 'Hostel'];
const suggestedName = (name) => suggestedNames.find((item) => item.toLowerCase() === name.toLowerCase()) || name;
const categoryFields = 'id AS "_id", name, slug';
const listCategories = async (_req, res) => {
    const result = await propertyDb_1.pool.query(`SELECT DISTINCT ON (LOWER(name)) ${categoryFields} FROM property_categories ORDER BY LOWER(name), name`);
    res.json(result.rows);
};
exports.listCategories = listCategories;
const listMyCategories = async (req, res) => {
    const result = await propertyDb_1.pool.query(`SELECT ${categoryFields} FROM property_categories WHERE tenant_id = $1 ORDER BY name`, [req.user.id]);
    res.json(result.rows);
};
exports.listMyCategories = listMyCategories;
const createCategory = async (req, res) => {
    const name = normalizeName(req.body.name);
    if (name.length < 2 || name.length > 60)
        return res.status(400).json({ message: 'Nama kategori harus 2–60 karakter.' });
    const slug = slugify(name);
    if (!slug)
        return res.status(400).json({ message: 'Nama kategori harus mengandung huruf atau angka.' });
    try {
        const canonical = await propertyDb_1.pool.query(`SELECT name FROM property_categories
            WHERE LOWER(regexp_replace(trim(name), '\\s+', ' ', 'g'))=LOWER($1) ORDER BY id LIMIT 1`, [name]);
        const displayName = canonical.rows[0]?.name || suggestedName(name);
        const result = await propertyDb_1.pool.query(`INSERT INTO property_categories (tenant_id, name, slug) VALUES ($1,$2,$3)
             ON CONFLICT (tenant_id,slug) DO NOTHING RETURNING ${categoryFields}`, [req.user.id, displayName, slug]);
        if (result.rowCount)
            return res.status(201).json(result.rows[0]);
        const existing = await propertyDb_1.pool.query(`SELECT ${categoryFields} FROM property_categories WHERE tenant_id=$1 AND slug=$2`, [req.user.id, slug]);
        if (existing.rowCount && normalizeName(existing.rows[0].name).toLowerCase() === name.toLowerCase())
            return res.json(existing.rows[0]);
        res.status(409).json({ message: 'Nama kategori mirip dengan kategori yang sudah ada.' });
    }
    catch (error) {
        res.status(500).json({ message: 'Kategori gagal ditambahkan.' });
    }
};
exports.createCategory = createCategory;
const updateCategory = async (req, res) => {
    const name = normalizeName(req.body.name);
    if (name.length < 2 || name.length > 60)
        return res.status(400).json({ message: 'Nama kategori harus 2–60 karakter.' });
    if (!slugify(name))
        return res.status(400).json({ message: 'Nama kategori harus mengandung huruf atau angka.' });
    try {
        const canonical = await propertyDb_1.pool.query(`SELECT name FROM property_categories
            WHERE LOWER(regexp_replace(trim(name), '\\s+', ' ', 'g'))=LOWER($1) AND id<>$2 ORDER BY id LIMIT 1`, [name, req.params.id]);
        const result = await propertyDb_1.pool.query(`UPDATE property_categories SET name=$1, slug=$2 WHERE id=$3 AND tenant_id=$4 RETURNING ${categoryFields}`, [canonical.rows[0]?.name || suggestedName(name), slugify(name), req.params.id, req.user.id]);
        if (!result.rowCount)
            return res.status(404).json({ message: 'Kategori tidak ditemukan.' });
        res.json(result.rows[0]);
    }
    catch (error) {
        if (error.code === '23505')
            return res.status(409).json({ message: 'Kategori dengan nama tersebut sudah ada.' });
        res.status(500).json({ message: 'Kategori gagal diperbarui.' });
    }
};
exports.updateCategory = updateCategory;
const deleteCategory = async (req, res) => {
    const result = await propertyDb_1.pool.query('DELETE FROM property_categories WHERE id=$1 AND tenant_id=$2 RETURNING id', [req.params.id, req.user.id]);
    if (!result.rowCount)
        return res.status(404).json({ message: 'Kategori tidak ditemukan.' });
    res.json({ message: 'Kategori berhasil dihapus.' });
};
exports.deleteCategory = deleteCategory;
