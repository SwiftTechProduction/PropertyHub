import { isValidImageDataUrl } from './rentalRules';

export const validImageSource = (value: unknown) => {
    if (typeof value !== 'string') return false;

    if (value.startsWith('data:')) {
        return isValidImageDataUrl(value, ['image/jpeg', 'image/png'], 5_000_000);
    }

    if (value.length > 1000) return false;

    try {
        const url = new URL(value);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
        return false;
    }
};

export const validPropertyImages = (images: unknown) => {
    if (!Array.isArray(images) || images.length > 5) return false;

    let totalLength = 0;
    for (const image of images) {
        if (!validImageSource(image)) return false;
        totalLength += image.length;
    }

    return totalLength <= 4_000_000;
};
