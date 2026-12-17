export const availableUnitsSql = (room: string) => `GREATEST(0, ${room}.total_units)`;

export const openRoomSql = (room: string, date: string) => `COALESCE((SELECT inventory_open.is_available FROM room_availability inventory_open
    WHERE inventory_open.room_id=${room}.id AND inventory_open.stay_date=${date}::date),TRUE)`;