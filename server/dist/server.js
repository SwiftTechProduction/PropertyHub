"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const propertyDb_1 = require("./propertyDb");
const app_1 = __importDefault(require("./app"));
const rentalBookingController_1 = require("./controllers/rentalBookingController");
const PORT = process.env.PORT || 5000;
/** Memastikan konfigurasi valid, menyiapkan skema, lalu menjalankan API HTTP. */
const start = async () => {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET must be configured before starting the server');
    }
    await (0, propertyDb_1.initializePropertyDatabase)();
    await (0, rentalBookingController_1.syncRentalBookingStates)();
    setInterval(() => { void (0, rentalBookingController_1.syncRentalBookingStates)().catch((error) => console.error('Gagal memperbarui booking:', error)); }, 60_000);
    app_1.default.listen(PORT, () => console.log(`Server running on port ${PORT}`));
};
start().catch(async (error) => {
    console.error('Server gagal dijalankan:', error.message || 'Kesalahan yang tidak diketahui.');
    if (error.code === 'XX000' || error.code === 'ENOTFOUND' || /PROPERTY_DATABASE_URL/i.test(error.message || '')) {
        console.error('Buat database PostgreSQL baru khusus PropertyHub, lalu isi PROPERTY_DATABASE_URL di server/.env.');
    }
    await propertyDb_1.pool.end();
    process.exitCode = 1;
});
