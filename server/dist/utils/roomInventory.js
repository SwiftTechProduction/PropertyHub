"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.openRoomSql = exports.availableUnitsSql = void 0;
const availableUnitsSql = (room, date = 'dates.stay_date') => `GREATEST(0, ${room}.total_units - (SELECT COUNT(*) FROM bookings inventory_booking
    WHERE inventory_booking.room_id=${room}.id AND inventory_booking.check_in<=${date}::date AND inventory_booking.check_out>${date}::date
    AND (inventory_booking.status IN ('waiting_for_confirmation','confirmed') OR
        (inventory_booking.status='waiting_for_payment' AND inventory_booking.payment_deadline>NOW()))))`;
exports.availableUnitsSql = availableUnitsSql;
const openRoomSql = (room, date) => `COALESCE((SELECT inventory_open.is_available FROM room_availability inventory_open
    WHERE inventory_open.room_id=${room}.id AND inventory_open.stay_date=${date}::date),TRUE)`;
exports.openRoomSql = openRoomSql;
