import { useEffect, useRef } from 'react';
import { FaTimes } from 'react-icons/fa';
import { formatRupiah } from '../../utils/currency';

const BookingConfirmation = ({ property, room, checkIn, checkOut, guests, nights, total, busy, error, onCancel, onConfirm }: { property: string; room: string; checkIn: string; checkOut: string; guests: string; nights: number; total: number; busy: boolean; error: string; onCancel: () => void; onConfirm: () => void }) => {
    const dialog = useRef<HTMLDialogElement>(null);
    useEffect(() => { dialog.current?.showModal(); }, []);
    return <dialog ref={dialog} className="booking-dialog" onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }} aria-labelledby="booking-dialog-title">
        <div className="booking-dialog-heading"><div><span className="rental-kicker">DETAIL PESANAN</span><h2 id="booking-dialog-title">Konfirmasi booking</h2></div><button type="button" title="Tutup" aria-label="Tutup" disabled={busy} onClick={onCancel}><FaTimes /></button></div>
        {busy ? <div className="booking-dialog-loading" role="status" aria-live="polite"><span className="booking-spinner" aria-hidden="true" /><strong>Menyiapkan booking</strong><span>Mohon tunggu sebentar</span></div> : <><div className="booking-dialog-property"><strong>{property}</strong><span>{room}</span></div>
        <dl><div><dt>Check-in</dt><dd>{checkIn.split('-').reverse().join('/')}</dd></div><div><dt>Check-out</dt><dd>{checkOut.split('-').reverse().join('/')}</dd></div><div><dt>Tamu</dt><dd>{guests} orang</dd></div><div><dt>Durasi</dt><dd>{nights} malam</dd></div><div className="booking-dialog-total"><dt>Total</dt><dd>{formatRupiah(total)}</dd></div></dl>
        {error && <p className="rental-alert" role="alert">{error}</p>}
        <div className="booking-dialog-actions"><button type="button" className="button-secondary" onClick={onCancel}>Tidak, kembali</button><button type="button" className="dark-action" onClick={onConfirm}>Ya, pesan kamar</button></div></>}
    </dialog>;
};

export default BookingConfirmation;