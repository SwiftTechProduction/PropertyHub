"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.openRoomSql = exports.availableUnitsSql = void 0;
const availableUnitsSql = (room) => `GREATEST(0, ${room}.total_units)`;
exports.availableUnitsSql = availableUnitsSql;
const openRoomSql = (room, date) => `COALESCE((SELECT inventory_open.is_available FROM room_availability inventory_open
    WHERE inventory_open.room_id=${room}.id AND inventory_open.stay_date=${date}::date),TRUE)`;
exports.openRoomSql = openRoomSql;
