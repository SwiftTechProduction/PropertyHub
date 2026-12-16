import { useEffect, useState } from 'react';
import api from '../../utils/axios';
import type { RentalProperty } from '../../types';
import { indonesiaToday } from '../../utils/date';

type CalendarEntry = { roomId: number | string; roomName: string; propertyId: number | string; propertyTitle: string; date: string; tenantAvailable: boolean; hasRoom: boolean; manualStatus: 'available' | 'closed' | 'booked'; availableUnits: number; totalUnits: number };
const monthBounds = (month: string) => ({ from: `${month}-01`, to: new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10) });
const AvailabilityReport = ({ properties }: { properties: RentalProperty[] }) => {
    const month = indonesiaToday().slice(0, 7);
    const [range, setRange] = useState(monthBounds(month));
    const [propertyId, setPropertyId] = useState('');
    const [entries, setEntries] = useState<CalendarEntry[]>([]);
    const [error, setError] = useState('');

    useEffect(() => {
        let cancelled = false;
        api.get('/properties/reports/availability', { params: { ...range, propertyId: propertyId || undefined } })
            .then(({ data }) => { if (!cancelled) setEntries(data); })
            .catch((caught) => { if (!cancelled) setError(caught.response?.data?.message || 'Kalender ketersediaan gagal dimuat.'); });
        return () => { cancelled = true; };
    }, [range, propertyId, properties]);

    const dates = [...new Set(entries.map((item) => item.date.slice(0, 10)))];
    const rooms = [...new Map(entries.map((item) => [String(item.roomId), item])).values()];
    const selectMonth = (value: string) => setRange(monthBounds(value));

    return <section className="dashboard-section availability-report"><div className="dashboard-section-heading"><div><span className="rental-kicker">KALENDER PROPERTI</span><h2>Ketersediaan unit</h2></div></div><div className="report-filters"><label>Bulan<input type="month" value={range.from.slice(0, 7)} onChange={(event) => { if (event.target.value) selectMonth(event.target.value); }} /></label><label>Properti<select value={propertyId} onChange={(event) => setPropertyId(event.target.value)}><option value="">Semua properti</option>{properties.map((property) => <option value={property._id} key={property._id}>{property.title}</option>)}</select></label></div>{error && <p className="rental-alert" role="alert">{error}</p>}<div className="availability-calendar-scroll"><table className="availability-calendar"><thead><tr><th>Properti / tipe kamar</th>{dates.map((date) => <th key={date}>{Number(date.slice(-2))}</th>)}</tr></thead><tbody>{rooms.map((room) => <tr key={room.roomId}><th>{room.propertyTitle}<small>{room.roomName} · {room.totalUnits} unit</small></th>{dates.map((date) => { const entry = entries.find((item) => String(item.roomId) === String(room.roomId) && item.date === date); const closed = !entry?.tenantAvailable; const available = entry?.availableUnits ?? 0; const label = closed ? 'Ditutup' : `${available} dari ${entry?.totalUnits} unit tersedia`; return <td className={closed ? 'availability-closed' : available === 0 ? 'availability-booked' : 'availability-open'} key={date} title={`${date}: ${label}`} aria-label={`${date}: ${label}`}>{closed ? '×' : available}</td>; })}</tr>)}</tbody></table></div><p className="availability-legend"><span>Angka: unit tersedia</span><span>0: penuh</span><span>×: ditutup</span></p></section>;
};

export default AvailabilityReport;
