import 'dotenv/config';
import express from 'express';
import authRoutes from './routes/auth';
import propertyRoutes from './routes/properties';
import categoryRoutes from './routes/categories';
import { corsMiddleware } from './middleware/cors';
import { protect } from './middleware/auth';
import { createRentalBooking, getMyRentalBookings, getTenantRentalBookings, cancelRentalBooking, submitPaymentProof, updateRentalBookingStatus, syncRentalBookingStates } from './controllers/rentalBookingController';

const app = express();
app.use(corsMiddleware);
app.use(express.json({ limit: '9mb' }));
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/properties', propertyRoutes);
const userOnly = (req, res, next) => req.user.role === 'user' ? next() : res.status(403).json({ message: 'Hanya akun penyewa yang dapat melakukan tindakan ini.' });
const tenantOnly = (req, res, next) => req.user.role === 'tenant' ? next() : res.status(403).json({ message: 'Hanya tenant yang dapat melakukan tindakan ini.' });
const bookingAction = (action) => (req, res, next) => Promise.resolve(action(req, res)).catch(next);
app.post('/api/bookings', protect, userOnly, bookingAction(createRentalBooking));
app.get('/api/bookings/mine', protect, userOnly, bookingAction(getMyRentalBookings));
app.get('/api/bookings/tenant', protect, tenantOnly, bookingAction(getTenantRentalBookings));
app.patch('/api/bookings/:id/cancel', protect, userOnly, bookingAction(cancelRentalBooking));
app.post('/api/bookings/:id/payment-proof', protect, userOnly, bookingAction(submitPaymentProof));
app.patch('/api/bookings/:id/status', protect, tenantOnly, bookingAction(updateRentalBookingStatus));
app.get('/api/cron/bookings', bookingAction(async (req, res) => {
	if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) return res.status(401).json({ message: 'Tidak diizinkan.' });
	await syncRentalBookingStates();
	res.json({ message: 'Status booking diperbarui.' });
}));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

export default app;
