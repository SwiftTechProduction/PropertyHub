import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaArrowRight } from 'react-icons/fa';
import api from '../utils/axios';
import { formatRupiah } from '../utils/currency';
import { useAuth } from '../context/AuthContext';
import { readPaymentProof } from '../utils/fileValidation';
import type { RentalBooking } from '../types';

type Result = { items: RentalBooking[]; total: number; pageCount: number };
const statusLabels: Record<string, string> = {
    waiting_for_payment: 'Menunggu pembayaran', waiting_for_confirmation: 'Menunggu konfirmasi',
    confirmed: 'Dikonfirmasi', completed: 'Selesai', rejected: 'Ditolak', cancelled: 'Dibatalkan', expired: 'Kedaluwarsa'
};

const UserRentalDashboard = () => {
    const { user } = useAuth();
    const [result, setResult] = useState<Result>({ items: [], total: 0, pageCount: 0 });
    const [query, setQuery] = useState({ search: '', status: '', from: '', to: '', page: 1 });
    const [searchText, setSearchText] = useState('');
    const [proofs, setProofs] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const load = async () => {
        try {
            const { data } = await api.get('/bookings/mine', { params: query });
            setResult(data);
        } catch (caught) {
            setError(caught.response?.data?.message || 'Riwayat booking gagal dimuat.');
        }
    };
    useEffect(() => {
        void load();
        const timer = window.setInterval(() => void load(), 60000);
        return () => window.clearInterval(timer);
    }, [query]);

    const selectProof = async (booking: RentalBooking, file?: File) => {
        const id = String(booking._id);
        setProofs((all) => ({ ...all, [id]: '' }));
        if (!file) return;
        try {
            const proof = await readPaymentProof(file);
            setProofs((all) => ({ ...all, [id]: proof }));
            setError('');
        } catch (caught) {
            setError(caught.message);
        }
    };

    const uploadProof = async (booking: RentalBooking) => {
        setBusy(true); setError(''); setNotice('');
        try {
            await api.post(`/bookings/${booking._id}/payment-proof`, { paymentProof: proofs[String(booking._id)] });
            setNotice('Bukti pembayaran dikirim ke tenant.');
            await load();
        } catch (caught) {
            setError(caught.response?.data?.message || 'Bukti pembayaran gagal dikirim.');
            await load();
        } finally { setBusy(false); }
    };

    const cancelBooking = async (booking: RentalBooking) => {
        if (!window.confirm(`Batalkan booking #${booking._id}?`)) return;
        setBusy(true); setError(''); setNotice('');
        try {
            await api.patch(`/bookings/${booking._id}/cancel`);
            setNotice('Booking berhasil dibatalkan.');
            await load();
        } catch (caught) {
            setError(caught.response?.data?.message || 'Booking gagal dibatalkan.');
            await load();
        } finally { setBusy(false); }
    };

    return <main className="rental-dashboard">
        <header className="dashboard-heading"><div><span className="rental-kicker">PENYEWA PROPERTYHUB</span><h1>Halo, {user?.name.split(' ')[0]}.</h1></div><Link className="dashboard-home-link" to="/">Cari tempat menginap <FaArrowRight /></Link></header>
        {error && <p className="rental-alert" role="alert">{error}</p>}{notice && <p className="rental-success" role="status">{notice}</p>}
        <section className="dashboard-section">
            <div className="dashboard-section-heading"><div><span className="rental-kicker">RIWAYAT TRANSAKSI · {result.total} PESANAN</span><h2>Booking kamu</h2></div></div>
            <div className="order-filters">
                <form onSubmit={(event) => { event.preventDefault(); setQuery((current) => ({ ...current, search: searchText.trim(), page: 1 })); }}><input aria-label="Cari nomor booking atau properti" placeholder="Nomor booking atau properti" value={searchText} onChange={(event) => setSearchText(event.target.value)} /><button className="button-small">Cari</button></form>
                <select aria-label="Filter status" value={query.status} onChange={(event) => setQuery((current) => ({ ...current, status: event.target.value, page: 1 }))}><option value="">Semua status</option>{Object.entries(statusLabels).map(([key, value]) => <option value={key} key={key}>{value}</option>)}</select>
                <label>Dari<input type="date" value={query.from} onChange={(event) => setQuery((current) => ({ ...current, from: event.target.value, page: 1 }))} /></label>
                <label>Sampai<input type="date" min={query.from} value={query.to} onChange={(event) => setQuery((current) => ({ ...current, to: event.target.value, page: 1 }))} /></label>
            </div>
            <div className="booking-list">{result.items.map((booking) => <article className="booking-row user-booking-row" key={booking._id}>
                <div className="booking-property-thumb"><img src={booking.image || 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=300&q=75'} alt="" /></div>
                <div className="booking-info"><h3>{booking.propertyTitle}</h3><p>Order #{booking._id} · {booking.roomName} · {booking.checkIn.slice(0, 10)} — {booking.checkOut.slice(0, 10)}</p><p>{booking.guests} tamu · Tenant {booking.tenantName}</p>{booking.status === 'waiting_for_payment' && booking.tenantEmail && <p>Informasi transfer: <a href={`mailto:${booking.tenantEmail}`}>{booking.tenantEmail}</a></p>}<Link to={`/properties/${booking.propertyId}`} className="booking-detail-link">Detail penginapan</Link></div>
                <div className="booking-actions"><strong>{formatRupiah(Number(booking.amount))}</strong><span className={`booking-status status-${booking.status}`}>{statusLabels[booking.status] || booking.status}</span>
                    {booking.status === 'waiting_for_payment' && <><small>Tenggat {booking.paymentDeadline && new Date(booking.paymentDeadline).toLocaleString('id-ID')}</small><label className="proof-file-label">Bukti transfer JPG/PNG, maks. 1 MB<input type="file" accept=".jpg,.png" onChange={(event) => void selectProof(booking, event.target.files?.[0])} /></label><button className="approve-action" disabled={busy || !proofs[String(booking._id)]} onClick={() => void uploadProof(booking)}>Kirim bukti</button><button className="reject-action" disabled={busy} onClick={() => void cancelBooking(booking)}>Batalkan booking</button></>}
                </div>
            </article>)}</div>
            {!result.items.length && <p className="dashboard-empty">Tidak ada booking yang cocok.</p>}
            {result.pageCount > 1 && <div className="catalog-pagination"><button disabled={query.page <= 1} onClick={() => setQuery((current) => ({ ...current, page: current.page - 1 }))}>Sebelumnya</button><span>Halaman {query.page} dari {result.pageCount}</span><button disabled={query.page >= result.pageCount} onClick={() => setQuery((current) => ({ ...current, page: current.page + 1 }))}>Berikutnya</button></div>}
        </section>
    </main>;
};

export default UserRentalDashboard;