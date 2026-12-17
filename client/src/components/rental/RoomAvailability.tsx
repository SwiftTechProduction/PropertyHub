import { useEffect, useState } from 'react';
import api from '../../utils/axios';
import { indonesiaToday } from '../../utils/date';

type AvailabilityStatus = 'available' | 'closed';
const statusNames: Record<AvailabilityStatus, string> = { available: 'Tersedia', closed: 'Ditutup' };

const RoomAvailability = ({ propertyId, roomId, onReload }: { propertyId: string | number; roomId: string | number; onReload: () => Promise<void> }) => {
    const [date, setDate] = useState(indonesiaToday);
    const [status, setStatus] = useState<AvailabilityStatus>('available');
    const [isAvailable, setIsAvailable] = useState(true);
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
        api.get(`/properties/${propertyId}/rooms/${roomId}/availability`, { params: { date } })
            .then(({ data }) => {
                if (cancelled) return;
                setStatus(data.isAvailable ? 'available' : 'closed'); setIsAvailable(data.isAvailable); setTotalUnits(data.totalUnits); setAvailableUnits(data.availableUnits); setReady(true);
            })
            .catch((caught) => { if (!cancelled) setError(caught.response?.data?.message || 'Status kamar gagal dimuat.'); })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [date, propertyId, roomId]);

    const save = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault(); setBusy(true); setError(''); setMessage('');
        try {
            const { data } = await api.put(`/properties/${propertyId}/rooms/${roomId}/availability`, { date, isAvailable: status === 'available' });
            setAvailableUnits(data.availableUnits); setIsAvailable(data.isAvailable);
            setMessage(`Status ${statusNames[status]} untuk ${date.split('-').reverse().join('/')} berhasil disimpan.`);
            await onReload();
        } catch (caught) { setError(caught.response?.data?.message || 'Ketersediaan gagal diperbarui.'); }
        finally { setBusy(false); }
    };

    return <form className="availability-setter" onSubmit={(event) => void save(event)}>
        <label>Tanggal<input type="date" required disabled={busy} value={date} onChange={(event) => setDate(event.target.value)} /></label>
        <label>Status<select value={status} disabled={loading || busy || !ready} onChange={(event) => setStatus(event.target.value as AvailabilityStatus)}><option value="available">Tersedia</option><option value="closed">Ditutup</option></select></label>
        <button className="button-small" disabled={busy || loading || !ready}>Simpan tanggal</button>
        {loading && <p className="availability-note" role="status">Memuat status...</p>}
        {!loading && ready && <p className="availability-note">{isAvailable ? `Tersedia ${availableUnits} dari ${totalUnits} unit pada tanggal ini.` : 'Kamar ditutup untuk tanggal ini.'}</p>}
        {message && <p className="availability-success" role="status">{message}</p>}
        {error && <p className="rental-alert" role="alert">{error}</p>}
    </form>;
};

export default RoomAvailability;