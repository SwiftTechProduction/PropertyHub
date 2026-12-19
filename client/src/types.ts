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
    rating: number;
    reviewCount: number;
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
    unitsBooked?: number;
    availableUnits?: number;
    totalPrice?: number | string | null;
    isAvailable?: boolean;
}

export interface RentalBooking {
    _id: number | string;
    checkIn: string;
    checkOut: string;
    guests: number;
    amount: number;
    status: 'waiting_for_payment' | 'waiting_for_confirmation' | 'confirmed' | 'completed' | 'rejected' | 'cancelled' | 'expired';
    paymentProof?: string;
    hasReview?: boolean;
    paymentDeadline?: string;
    gatewayOrderId?: string | null;
    gatewayProvider?: string | null;
    gatewayAmount?: number | string | null;
    gatewayCurrency?: string | null;
    propertyId?: number | string;
    propertyTitle: string;
    city?: string;
    image?: string;
    roomName: string;
    tenantName?: string;
    tenantEmail?: string;
    guestName?: string;
    guestEmail?: string;
}

