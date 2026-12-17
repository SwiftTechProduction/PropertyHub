import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { initializePropertyDatabase, pool, withPropertyTransaction } from './propertyDb';

const sampleProperties = [
    { title: 'Rumah Teduh Ciumbuleuit', city: 'Bandung', address: 'Ciumbuleuit', type: 'Villa', description: 'Rumah terang di area yang sejuk, dengan teras untuk menikmati pagi dan akses mudah ke pusat kota.', guests: 4, price: 680000, units: 2, image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80', amenities: ['Wi-Fi', 'Dapur', 'Parkir', 'Teras'], room: 'Kamar keluarga' },
    { title: 'Studio Sore di Kemang', city: 'Jakarta', address: 'Kemang, Jakarta Selatan', type: 'Apartment', description: 'Studio modern yang nyaman untuk perjalanan kerja maupun akhir pekan di Jakarta.', guests: 2, price: 520000, units: 3, image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=80', amenities: ['Wi-Fi', 'Kolam renang', 'Gym', 'Dapur'], room: 'Studio queen' },
    { title: 'Paviliun Pagi Prawirotaman', city: 'Yogyakarta', address: 'Prawirotaman', type: 'Guest house', description: 'Paviliun tenang dekat tempat makan dan ruang seni, dengan halaman rindang untuk bersantai.', guests: 3, price: 390000, units: 2, image: 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1000&q=80', amenities: ['Wi-Fi', 'Sarapan', 'Taman', 'AC'], room: 'Kamar paviliun' },
    { title: 'Sela Villa Ubud', city: 'Bali', address: 'Tegallalang, Ubud', type: 'Villa', description: 'Villa dengan ruang terbuka dan kolam pribadi, cocok untuk tinggal lebih lama bersama keluarga.', guests: 5, price: 1250000, units: 1, image: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1000&q=80', amenities: ['Kolam pribadi', 'Wi-Fi', 'Dapur', 'Pemandangan taman'], room: 'Villa dua kamar' },
    { title: 'Apartemen Tepi Kota', city: 'Surabaya', address: 'Darmo, Surabaya', type: 'Apartment', description: 'Apartemen praktis dengan akses transportasi, pusat kuliner, dan area bisnis.', guests: 2, price: 460000, units: 2, image: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1000&q=80', amenities: ['Wi-Fi', 'Parkir', 'Dapur kecil', 'Keamanan 24 jam'], room: 'One bedroom' },
    { title: 'Pondok Pinus Lembang', city: 'Bandung', address: 'Lembang', type: 'Homestay', description: 'Homestay bernuansa kayu dengan area bersama yang lapang dan udara pegunungan.', guests: 6, price: 780000, units: 2, image: 'https://images.unsplash.com/photo-1449158743715-0a90ebb6d2d8?auto=format&fit=crop&w=1000&q=80', amenities: ['Wi-Fi', 'Dapur', 'Area BBQ', 'Parkir'], room: 'Kamar keluarga' }
];

const seedPropertyDatabase = async () => {
    try {
        if (process.env.NODE_ENV === 'production') throw new Error('Seed demo hanya boleh dijalankan di development.');
        await initializePropertyDatabase();
        await withPropertyTransaction(async (client) => {
            const password = await bcrypt.hash('property123', 10);
            const tenant = await client.query(
                `INSERT INTO users (name, email, password, role, is_verified)
                 VALUES ('Demo Tenant', 'tenant@propertyhub.test', $1, 'tenant', TRUE)
                 ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password = EXCLUDED.password,
                    role = 'tenant', is_verified = TRUE, is_deleted = FALSE, updated_at = NOW()
                 RETURNING id`, [password]
            );
            await client.query(
                `INSERT INTO users (name, email, password, role, is_verified)
                 VALUES ('Demo Penyewa', 'user@propertyhub.test', $1, 'user', TRUE)
                 ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password = EXCLUDED.password,
                    role = 'user', is_verified = TRUE, is_deleted = FALSE, updated_at = NOW()`, [password]
            );
            const categoryIds = new Map<string, number>();
            for (const name of ['Villa', 'Apartemen', 'Guest house', 'Homestay']) {
                const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                const category = await client.query(
                    `INSERT INTO property_categories (tenant_id, name, slug) VALUES ($1,$2,$3)
                     ON CONFLICT (tenant_id, slug) DO UPDATE SET name=EXCLUDED.name RETURNING id`,
                    [tenant.rows[0].id, name, slug]
                );
                categoryIds.set(name, category.rows[0].id);
            }
            for (const sample of sampleProperties) {
                const categoryName = sample.type === 'Apartment' ? 'Apartemen' : sample.type;
                const categoryId = categoryIds.get(categoryName);
                const existing = await client.query('SELECT id FROM properties WHERE tenant_id = $1 AND title = $2', [tenant.rows[0].id, sample.title]);
                let propertyId: number;
                if (existing.rowCount) {
                    propertyId = existing.rows[0].id;
                    await client.query(
                        `UPDATE properties SET category_id=$1, description=$2, city=$3, address=$4, property_type=$5, guest_capacity=$6,
                         base_price=$7, image=$8, amenities=$9::jsonb, is_active=TRUE, updated_at=NOW() WHERE id=$10`,
                        [categoryId, sample.description, sample.city, sample.address, sample.type, sample.guests, sample.price, sample.image, JSON.stringify(sample.amenities), propertyId]
                    );
                } else {
                    const inserted = await client.query(
                        `INSERT INTO properties (tenant_id, category_id, title, description, city, address, property_type, guest_capacity, base_price, image, amenities)
                         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb) RETURNING id`,
                        [tenant.rows[0].id, categoryId, sample.title, sample.description, sample.city, sample.address, sample.type, sample.guests, sample.price, sample.image, JSON.stringify(sample.amenities)]
                    );
                    propertyId = inserted.rows[0].id;
                }
                const room = await client.query('SELECT id FROM property_rooms WHERE property_id = $1 AND name = $2', [propertyId, sample.room]);
                if (!room.rowCount) {
                    await client.query(
                        'INSERT INTO property_rooms (property_id, name, capacity, total_units, base_price) VALUES ($1,$2,$3,$4,$5)',
                        [propertyId, sample.room, sample.guests, sample.units, sample.price]
                    );
                } else {
                    await client.query('UPDATE property_rooms SET capacity=$1, total_units=$2, base_price=$3 WHERE id=$4', [sample.guests, sample.units, sample.price, room.rows[0].id]);
                }
            }
        });
        console.log('PropertyHub demo stays added.');
        console.log('Tenant: tenant@propertyhub.test');
        console.log('Penyewa: user@propertyhub.test');
        console.log('Password for both: property123');
    } catch (error) {
        console.error('Gagal mengisi database properti:', error);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
};

void seedPropertyDatabase();
