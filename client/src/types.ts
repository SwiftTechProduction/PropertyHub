/** Tipe data akun yang disimpan di browser setelah login. */
export interface User {
    _id: number | string;
    name: string;
    email: string;
    role: 'user' | 'tenant';
    profileImage?: string;
    phone?: string;
    businessName?: string;
    token?: string;
    isVerified?: boolean;
}

export interface RentalProperty {
    _id: number | string;
    tenantId: number | string;
    title: string;
    description: string;
    city: string;
    address: string;
    propertyType: string;
    category?: string;
    categoryId?: number | string | null;
    guestCapacity: number;
    basePrice: number;
    startingPrice?: number;
    image: string;
    images?: string[];
    amenities: string[];
    isActive: boolean;
    tenantName: string;
    isAvailable?: boolean;
}

export interface PropertyRoom {
    _id: number | string;
    name: string;
    description: string;
    capacity: number;
    totalUnits: number;
    basePrice: number;
    images?: string[];
    availableUnits?: number;
    totalPrice?: number | string | null;
    isAvailable?: boolean;
}

