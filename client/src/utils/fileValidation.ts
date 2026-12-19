const readAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('File tidak dapat dibaca.'));
    reader.readAsDataURL(file);
});

export const readProfilePhoto = async (file: File) => {
    if (!/\.(jpe?g|png|gif)$/i.test(file.name) || !['image/jpeg', 'image/png', 'image/gif'].includes(file.type) || file.size > 1_000_000) {
        throw new Error('Foto profil harus JPG/PNG/GIF dan maksimal 1 MB.');
    }
    return readAsDataUrl(file);
};

export const readPaymentProof = async (file: File) => {
    if (!/\.(jpg|png)$/i.test(file.name) || !['image/jpeg', 'image/png'].includes(file.type) || file.size === 0 || file.size > 1_000_000) {
        throw new Error('Bukti pembayaran harus JPG/PNG dan maksimal 1 MB.');
    }
    return readAsDataUrl(file);
};

export const readPropertyPhoto = async (file: File) => {
    if (!/\.(jpe?g|png)$/i.test(file.name) || !['image/jpeg', 'image/png'].includes(file.type) || file.size > 5_000_000) {
        throw new Error('Foto properti harus JPG/PNG dan maksimal 5 MB.');
    }
    return readAsDataUrl(file);
};
