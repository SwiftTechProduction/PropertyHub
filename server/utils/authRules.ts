export type PublicRegistrationRole = 'user' | 'tenant' | 'invalid';

/** Mengklasifikasikan role agar endpoint publik dapat menolak role dengan hak istimewa. */
export const resolvePublicRegistrationRole = (role: unknown): PublicRegistrationRole => {
    if (role === undefined || role === 'user') return 'user';
    if (role === 'tenant') return 'tenant';
    return 'invalid';
};
