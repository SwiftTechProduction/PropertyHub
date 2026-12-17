"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adjustedNightlyPrice = exports.isValidImageDataUrl = exports.isValidStayRange = exports.isValidIsoDate = void 0;
const isValidIsoDate = (value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
        return false;
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};
exports.isValidIsoDate = isValidIsoDate;
const isValidStayRange = (checkIn, checkOut) => (0, exports.isValidIsoDate)(checkIn) && (0, exports.isValidIsoDate)(checkOut) && checkOut > checkIn;
exports.isValidStayRange = isValidStayRange;
const isValidImageDataUrl = (value, mimeTypes, maxBytes) => {
    if (typeof value !== 'string')
        return false;
    const types = mimeTypes.map((type) => type.replace('/', '\\/')).join('|');
    const match = new RegExp(`^data:(?:${types});base64,([A-Za-z0-9+/]+={0,2})$`).exec(value);
    if (!match)
        return false;
    const data = Buffer.from(match[1], 'base64');
    return data.length > 0 && data.length <= maxBytes && data.toString('base64') === match[1];
};
exports.isValidImageDataUrl = isValidImageDataUrl;
const adjustedNightlyPrice = (basePrice, type, value) => {
    if (type === 'fixed')
        return value || 0;
    if (type === 'percent')
        return basePrice * (1 + (value || 0) / 100);
    return basePrice;
};
exports.adjustedNightlyPrice = adjustedNightlyPrice;
