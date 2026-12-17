"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validPropertyImages = exports.validImageSource = void 0;
const rentalRules_1 = require("./rentalRules");
const validImageSource = (value) => {
    if (typeof value !== 'string')
        return false;
    if (value.startsWith('data:')) {
        return (0, rentalRules_1.isValidImageDataUrl)(value, ['image/jpeg', 'image/png'], 5_000_000);
    }
    if (value.length > 1000)
        return false;
    try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:';
    }
    catch {
        return false;
    }
};
exports.validImageSource = validImageSource;
const validPropertyImages = (images) => {
    if (!Array.isArray(images) || images.length > 5)
        return false;
    let totalLength = 0;
    for (const image of images) {
        if (!(0, exports.validImageSource)(image))
            return false;
        totalLength += image.length;
    }
    return totalLength <= 4_000_000;
};
exports.validPropertyImages = validPropertyImages;
