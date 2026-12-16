import { useEffect, useState } from 'react';
import api from '../../utils/axios';
import { indonesiaToday } from '../../utils/date';

type AvailabilityStatus = 'available' | 'closed' | 'booked';
type CalendarEntry = { roomId: string | number; manualStatus: AvailabilityStatus; hasRoom: boolean; manualBookedUnits: number; totalUnits: number; availableUnits: number };
const statusNames: Record<AvailabilityStatus, string> = { available: 'Tersedia', closed: 'Ditutup', booked: 'Booked' };

const RoomAvailability = ({ propertyId, roomId, onReload }: { propertyId: string | number; roomId: string | number; onReload: () => Promise<void> }) => {
    const [date, setDate] = useState(indonesiaToday);
    const [status, setStatus] = useState<AvailabilityStatus>('available');
    const [hasRoom, setHasRoom] = useState(true);
    const [manualUnits, setManualUnits] = useState('1');
    const [totalUnits, setTotalUnits] = useState(0);
    const [availableUnits, setAvailableUnits] = useState(0);
    const [loading, setLoading] = useState(true);
    const [ready, setReady] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');

    useEffect(() => {
        let cancelled = false;
        setLoading(true); setReady(false); setError(''); setMessage('');
        if (!date) { setLoading(false); return () => { cancelled = true; }; }
        api.get('/properties/reports/availability', { params: { from: date, to: date, propertyId } })
            .then(({ data }: { data: CalendarEntry[] }) => {
                if (cancelled) return;
                const entry = data.find((item) => String(item.roomId) === String(roomId));
                if (!entry) { setError('Status kamar tidak ditemukan.'); return; }
                setStatus(entry.manualStatus); setHasRoom(entry.hasRoom); setManualUnits(String(entry.manualBookedUnits || 1)); setTotalUnits(entry.totalUnits); setAvailableUnits(entry.availableUnits); setReady(true);
            })
            .catch((caught) => { if (!cancelled) setError(caught.response?.data?.message || 'Status kamar gagal dimuat.'); })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [date, propertyId, roomId]);

    const save = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault(); setBusy(true); setError(''); setMessage('');
        try {
            const { data } = await api.put(`/properties/${propertyId}/rooms/${roomId}/availability`, { date, status, manualBookedUnits: Number(manualUnits) });
            setAvailableUnits(data.availableUnits); setHasRoom(data.availableUnits > 0);
            setMessage(`Status ${statusNames[status]} untuk ${date.split('-').reverse().join('/')} berhasil disimpan.`);
            await onReload();
        } catch (caught) { setError(caught.response?.data?.message || 'Ketersediaan gagal diperbarui.'); }
        finally { setBusy(false); }
    };

    return <form className="availability-setter" onSubmit={(event) => void save(event)}>
        <label>Tanggal<input type="date" required disabled={busy} value={date} onChange={(event) => setDate(event.target.value)} /></label>
        <label>Status<select value={status} disabled={loading || busy || !ready} onChange={(event) => setStatus(event.target.value as AvailabilityStatus)}><option value="available">Tersedia</option><option value="closed">Ditutup</option><option value="booked">Booked (manual)</option></select></label>
        {status === 'booked' && <label>Unit booked manual<input type="number" min="1" max={totalUnits} required disabled={busy || !ready} value={manualUnits} onChange={(event) => setManualUnits(event.target.value)} /></label>}
        <button className="button-small" disabled={busy || loading || !ready}>Simpan tanggal</button>
        {loading && <p className="availability-note" role="status">Memuat status...</p>}
        {!loading && ready && <p className="availability-note">Tersedia {availableUnits} dari {totalUnits} unit pada tanggal ini{!hasRoom ? ' · penuh atau ditutup' : ''}.</p>}
        {status === 'booked' && <p className="availability-note">Jumlah ini mencatat unit yang dipesan di luar aplikasi.</p>}
        {message && <p className="availability-success" role="status">{message}</p>}
        {error && <p className="rental-alert" role="alert">{error}</p>}
    </form>;
};

export default RoomAvailability;