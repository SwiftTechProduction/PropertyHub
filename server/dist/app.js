"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const auth_1 = __importDefault(require("./routes/auth"));
const properties_1 = __importDefault(require("./routes/properties"));
const categories_1 = __importDefault(require("./routes/categories"));
const cors_1 = require("./middleware/cors");
const auth_2 = require("./middleware/auth");
const rentalBookingController_1 = require("./controllers/rentalBookingController");
const app = (0, express_1.default)();
app.use(cors_1.corsMiddleware);
app.use(express_1.default.json({ limit: '9mb' }));
app.use('/api/auth', auth_1.default);
app.use('/api/categories', categories_1.default);
app.use('/api/properties', properties_1.default);
const userOnly = (req, res, next) => req.user.role === 'user' ? next() : res.status(403).json({ message: 'Hanya akun penyewa yang dapat melakukan tindakan ini.' });
const tenantOnly = (req, res, next) => req.user.role === 'tenant' ? next() : res.status(403).json({ message: 'Hanya tenant yang dapat melakukan tindakan ini.' });
const bookingAction = (action) => (req, res, next) => Promise.resolve(action(req, res)).catch(next);
app.post('/api/bookings', auth_2.protect, userOnly, bookingAction(rentalBookingController_1.createRentalBooking));
app.get('/api/bookings/mine', auth_2.protect, userOnly, bookingAction(rentalBookingController_1.getMyRentalBookings));
app.get('/api/bookings/tenant', auth_2.protect, tenantOnly, bookingAction(rentalBookingController_1.getTenantRentalBookings));
app.patch('/api/bookings/:id/cancel', auth_2.protect, userOnly, bookingAction(rentalBookingController_1.cancelRentalBooking));
app.post('/api/bookings/:id/payment-proof', auth_2.protect, userOnly, bookingAction(rentalBookingController_1.submitPaymentProof));
app.patch('/api/bookings/:id/status', auth_2.protect, tenantOnly, bookingAction(rentalBookingController_1.updateRentalBookingStatus));
app.get('/api/cron/bookings', bookingAction(async (req, res) => {
    if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`)
        return res.status(401).json({ message: 'Tidak diizinkan.' });
    await (0, rentalBookingController_1.syncRentalBookingStates)();
    res.json({ message: 'Status booking diperbarui.' });
}));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
exports.default = app;
