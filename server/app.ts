import 'dotenv/config';
import express from 'express';
import authRoutes from './routes/auth';
import propertyRoutes from './routes/properties';
import categoryRoutes from './routes/categories';
import { corsMiddleware } from './middleware/cors';

const app = express();
app.use(corsMiddleware);
app.use(express.json({ limit: '9mb' }));
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/properties', propertyRoutes);
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

export default app;
