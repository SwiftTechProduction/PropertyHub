import 'dotenv/config';
import { initializePropertyDatabase, pool } from './propertyDb';
import app from './app';
import { syncRentalBookingStates } from './controllers/rentalBookingController';

const PORT = process.env.PORT || 5000;

/** Memastikan konfigurasi valid, menyiapkan skema, lalu menjalankan API HTTP. */
const start = async () => {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET must be configured before starting the server');
    }

    await initializePropertyDatabase();
    await syncRentalBookingStates();
    setInterval(() => { void syncRentalBookingStates().catch((error) => console.error('Gagal memperbarui booking:', error)); }, 60_000);
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
};

start().catch(async (error) => {
    console.error('Server gagal dijalankan:', error.message || 'Kesalahan yang tidak diketahui.');
    if (error.code === 'XX000' || error.code === 'ENOTFOUND' || /PROPERTY_DATABASE_URL/i.test(error.message || '')) {
        console.error(
            'Buat database PostgreSQL baru khusus PropertyHub, lalu isi PROPERTY_DATABASE_URL di server/.env.'
        );
    }
    await pool.end();
    process.exitCode = 1;
});
