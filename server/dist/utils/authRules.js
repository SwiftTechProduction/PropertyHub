"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolvePublicRegistrationRole = void 0;
/** Mengklasifikasikan role agar endpoint publik dapat menolak role dengan hak istimewa. */
const resolvePublicRegistrationRole = (role) => {
    if (role === undefined || role === 'user')
        return 'user';
    if (role === 'tenant')
        return 'tenant';
    return 'invalid';
};
exports.resolvePublicRegistrationRole = resolvePublicRegistrationRole;
