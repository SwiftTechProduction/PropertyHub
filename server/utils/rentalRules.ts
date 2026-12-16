export const isValidIsoDate = (value: unknown): value is string => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

export const isValidStayRange = (checkIn: unknown, checkOut: unknown) =>
    isValidIsoDate(checkIn) && isValidIsoDate(checkOut) && checkOut > checkIn;

export const isValidImageDataUrl = (value: unknown, mimeTypes: string[], maxBytes: number) => {
    if (typeof value !== 'string') return false;
    const types = mimeTypes.map((type) => type.replace('/', '\\/')).join('|');
    const match = new RegExp(`^data:(?:${types});base64,([A-Za-z0-9+/]+={0,2})$`).exec(value);
    if (!match) return false;
    const data = Buffer.from(match[1], 'base64');
    return data.length > 0 && data.length <= maxBytes && data.toString('base64') === match[1];
};

export const adjustedNightlyPrice = (basePrice: number, type?: 'fixed' | 'percent', value?: number) => {
    if (type === 'fixed') return value || 0;
    if (type === 'percent') return basePrice * (1 + (value || 0) / 100);
    return basePrice;
};
