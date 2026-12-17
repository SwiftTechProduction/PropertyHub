import express from 'express';
import { getProperties, getPropertyById, getPropertyCalendar } from '../controllers/catalogController';
import { protect } from '../middleware/auth';

const router = express.Router();

router.get('/', getProperties);
router.get('/:id/calendar', getPropertyCalendar);
router.get('/:id', getPropertyById);

export default router;
