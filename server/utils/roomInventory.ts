export const availableUnitsSql = (room: string, date: string) => `GREATEST(0, ${room}.total_units
    - (SELECT COUNT(*)::int FROM bookings inventory_booking WHERE inventory_booking.room_id=${room}.id
       AND inventory_booking.status IN ('waiting_for_payment','waiting_for_confirmation','confirmed')
       AND inventory_booking.check_in<=${date}::date AND inventory_booking.check_out>${date}::date)
    - COALESCE((SELECT inventory_manual.manual_booked_units FROM room_availability inventory_manual
       WHERE inventory_manual.room_id=${room}.id AND inventory_manual.stay_date=${date}::date),0))`;

export const openRoomSql = (room: string, date: string) => `COALESCE((SELECT inventory_open.is_available FROM room_availability inventory_open
    WHERE inventory_open.room_id=${room}.id AND inventory_open.stay_date=${date}::date),TRUE)`;