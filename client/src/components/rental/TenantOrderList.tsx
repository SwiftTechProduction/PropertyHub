import { useEffect, useState } from 'react';
import api from '../../utils/axios';
import type { RentalBooking } from '../../types';

type Result = { items: RentalBooking[]; total: number; page: number; pageCount: number };
const statusNames: Record<string, string> = { waiting_for_payment: 'Menunggu pembayaran', waiting_for_confirmation: 'Konfirmasi pembayaran', confirmed: 'Dikonfirmasi', completed: 'Selesai', rejected: 'Ditolak', cancelled: 'Dibatalkan', expired: 'Kedaluwarsa' };
const TenantOrderList = () => {
    const [result, setResult] = useState<Result>({ items: [], total: 0, page: 1, pageCount: 0 });
    const [query, setQuery] = useState({ status: '', search: '', from: '', to: '', page: 1 });
    const [searchText, setSearchText] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        let cancelled = false;
        api.get('/bookings/tenant', { params: query }).then(({ data }) => { if (!cancelled) setResult(data); })
            .catch((caught) => { if (!cancelled) setError(caught.response?.data?.message || 'Order tenant gagal dimuat.'); });
        return () => { cancelled = true; };
    }, [query]);

    const decide = async (booking: RentalBooking, status: 'confirmed' | 'rejected') => {
        const prompt = status === 'confirmed' ? 'Konfirmasi bukti bayar dan terima order ini?' : 'Tolak bukti pembayaran dan pesanan ini?';
        if (!window.confirm(prompt)) return;
        setBusy(true); setError('');
        try { await api.patch(`/bookings/${booking._id}/status`, { status }); setQuery((current) => ({ ...current })); }
        catch (caught) { setError(caught.response?.data?.message || 'Status order gagal diperbarui.'); }
        finally { setBusy(false); }
    };

    return <section className="dashboard-section"><div className="dashboard-section-heading"><div><span className="rental-kicker">PESANAN MASUK</span><h2>Order tamu <small>({result.total})</small></h2></div></div><div className="order-filters"><form onSubmit={(event) => { event.preventDefault(); setQuery((current) => ({ ...current, search: searchText.trim(), page: 1 })); }}><input aria-label="Cari nomor order atau nama tamu" placeholder="No. order atau nama tamu" value={searchText} onChange={(event) => setSearchText(event.target.value)} /><button className="button-small">Cari</button></form><select aria-label="Filter status" value={query.status} onChange={(event) => setQuery((current) => ({ ...current, status: event.target.value, page: 1 }))}><option value="">Semua status</option>{Object.entries(statusNames).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select><label>Dari<input type="date" value={query.from} onChange={(event) => setQuery((current) => ({ ...current, from: event.target.value, page: 1 }))} /></label><label>Sampai<input type="date" min={query.from} value={query.to} onChange={(event) => setQuery((current) => ({ ...current, to: event.target.value, page: 1 }))} /></label></div>{error && <p className="rental-alert" role="alert">{error}</p>}
        <div className="booking-list">{result.items.map((booking) => <article className="booking-row" key={booking._id}><div className="booking-info"><h3>{booking.propertyTitle} · {booking.roomName}</h3><p>Order #{booking._id} · {booking.checkIn.slice(0, 10)} — {booking.checkOut.slice(0, 10)} · {booking.guests} tamu</p><p>{booking.guestName} · {booking.guestEmail}</p>{booking.paymentProof && <details><summary>Lihat bukti pembayaran</summary><img src={booking.paymentProof} alt={`Bukti pembayaran order ${booking._id}`} style={{ maxWidth: '100%', maxHeight: 400 }} /></details>}</div><div className="booking-actions"><strong>{formatAmount(Number(booking.amount))}</strong><span className={`booking-status status-${booking.status}`}>{statusNames[booking.status] || booking.status}</span>{booking.status === 'waiting_for_confirmation' && <div><button className="approve-action" disabled={busy} onClick={() => void decide(booking, 'confirmed')}>Terima</button><button className="reject-action" disabled={busy} onClick={() => void decide(booking, 'rejected')}>Tolak</button></div>}</div></article>)}</div>{!result.items.length && <p className="dashboard-empty">Tidak ada order yang cocok.</p>}{result.pageCount > 1 && <div className="catalog-pagination"><button disabled={query.page <= 1} onClick={() => setQuery((current) => ({ ...current, page: current.page - 1 }))}>Sebelumnya</button><span>Halaman {query.page} dari {result.pageCount}</span><button disabled={query.page >= result.pageCount} onClick={() => setQuery((current) => ({ ...current, page: current.page + 1 }))}>Berikutnya</button></div>}</section>;
};

const formatAmount = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
export default TenantOrderList;
