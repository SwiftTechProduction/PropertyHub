import { useState } from 'react';
import { FaEdit, FaTrash } from 'react-icons/fa';
import api from '../../utils/axios';
import { formatRupiah } from '../../utils/currency';
import type { PropertyRoom } from '../../types';

type Rule = {
    _id: number | string;
    roomId: number | string | null;
    startsOn: string;
    endsOn: string;
    adjustmentType: 'fixed' | 'percent';
    adjustmentValue: number;
    eventName: string;
};

type ManagedProperty = {
    _id: number | string;
    title: string;
    rooms: PropertyRoom[];
    priceRules: Rule[];
};

type Draft = {
    eventName: string;
    roomId: string;
    startsOn: string;
    endsOn: string;
    adjustmentType: 'fixed' | 'percent';
    adjustmentValue: string;
};

type RuleRow = Rule & {
    propertyId: string;
    propertyName: string;
    roomName: string;
    status: 'Berakhir' | 'Akan datang' | 'Aktif';
};

const emptyDraft: Draft = { eventName: '', roomId: '', startsOn: '', endsOn: '', adjustmentType: 'fixed', adjustmentValue: '' };
const formatDate = (date: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date.slice(0, 10)}T00:00:00Z`));

const SeasonalPriceManager = ({ properties, onReload }: { properties: ManagedProperty[]; onReload: () => Promise<void> }) => {
    const [propertyId, setPropertyId] = useState(String(properties[0]._id));
    const [draft, setDraft] = useState<Draft>(emptyDraft);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState('newest');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const selectedProperty = properties.find((item) => String(item._id) === propertyId);
    const property = selectedProperty || properties[0];
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
    const rules: RuleRow[] = [];
    const searchText = search.trim().toLocaleLowerCase('id-ID');

    for (const item of properties) {
        for (const rule of item.priceRules) {
            let roomName = 'Semua tipe kamar';

            if (rule.roomId) {
                const room = item.rooms.find((itemRoom) => String(itemRoom._id) === String(rule.roomId));
                roomName = room ? room.name : 'Kamar tidak ditemukan';
            }

            let status: RuleRow['status'] = 'Aktif';
            if (rule.endsOn.slice(0, 10) < today) {
                status = 'Berakhir';
            } else if (rule.startsOn.slice(0, 10) > today) {
                status = 'Akan datang';
            }

            const row: RuleRow = {
                ...rule,
                propertyId: String(item._id),
                propertyName: item.title,
                roomName,
                status
            };
            const rowText = `${row.eventName} ${row.propertyName} ${row.roomName} ${row.status}`;

            if (!rowText.toLocaleLowerCase('id-ID').includes(searchText)) {
                continue;
            }

            rules.push(row);
        }
    }

    if (sort === 'name') {
        rules.sort((first, second) => first.eventName.localeCompare(second.eventName, 'id'));
    } else if (sort === 'oldest') {
        rules.sort((first, second) => first.startsOn.localeCompare(second.startsOn));
    } else {
        rules.sort((first, second) => second.startsOn.localeCompare(first.startsOn));
    }

    const save = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setBusy(true);
        setError('');

        const body = {
            ...draft,
            eventName: draft.eventName.trim(),
            roomId: draft.roomId || null,
            adjustmentValue: Number(draft.adjustmentValue)
        };

        try {
            if (editingId) {
                await api.put(`/properties/${property._id}/pricing/${editingId}`, body);
            } else {
                await api.post(`/properties/${property._id}/pricing`, body);
            }

            setDraft(emptyDraft); setEditingId(null);
            await onReload();
        } catch (caught) {
            setError(caught.response?.data?.message || 'Aturan harga gagal disimpan.');
        } finally {
            setBusy(false);
        }
    };

    const edit = (rule: RuleRow) => {
        setPropertyId(rule.propertyId);
        setEditingId(String(rule._id));
        setDraft({
            eventName: rule.eventName || '',
            roomId: rule.roomId ? String(rule.roomId) : '',
            startsOn: String(rule.startsOn).slice(0, 10),
            endsOn: String(rule.endsOn).slice(0, 10),
            adjustmentType: rule.adjustmentType,
            adjustmentValue: String(rule.adjustmentValue)
        });
        setError('');
    };

    const remove = async (rule: RuleRow) => {
        if (!window.confirm('Hapus aturan harga tanggal ini?')) return;
        setBusy(true);
        setError('');

        try {
            await api.delete(`/properties/${rule.propertyId}/pricing/${rule._id}`);
            if (editingId === String(rule._id)) {
                setEditingId(null);
                setDraft(emptyDraft);
            }
            await onReload();
        } catch (caught) {
            setError(caught.response?.data?.message || 'Aturan harga gagal dihapus.');
        } finally {
            setBusy(false);
        }
    };

    return <section className="dashboard-section pricing-management">
        <div className="pricing-overview">
            <span className="rental-kicker">HARGA MUSIMAN</span>
            <h2>Atur harga tanggal khusus</h2>
            <p>Tetapkan harga nominal atau persentase untuk properti atau kamar tertentu.</p>
            <div className="pricing-tools">
                <input aria-label="Cari aturan harga" placeholder="Cari event, properti, kamar, atau status" value={search} onChange={(event) => setSearch(event.target.value)} />
                <select aria-label="Urutkan aturan harga" value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Tanggal terbaru</option><option value="oldest">Tanggal terlama</option><option value="name">Nama event A-Z</option></select>
            </div>
            <div className="pricing-table-scroll"><table className="pricing-table"><thead><tr><th>Event / properti</th><th>Tanggal</th><th>Harga</th><th>Status</th><th aria-label="Aksi" /></tr></thead><tbody>
                {rules.map((rule) => <tr key={rule._id}><td><strong>{rule.eventName || 'Tanpa nama event'}</strong><small>{rule.propertyName} · {rule.roomName}</small></td><td>{formatDate(rule.startsOn)}<br />{formatDate(rule.endsOn)}</td><td>{rule.adjustmentType === 'percent' ? `+${rule.adjustmentValue}%` : formatRupiah(Number(rule.adjustmentValue))}</td><td><span className={`pricing-status ${rule.status === 'Aktif' ? 'is-active' : rule.status === 'Berakhir' ? 'is-expired' : 'is-upcoming'}`}>{rule.status}</span></td><td><div className="pricing-actions"><button type="button" title="Edit aturan" aria-label={`Edit ${rule.eventName || 'aturan harga'}`} onClick={() => edit(rule)}><FaEdit /></button><button type="button" title="Hapus aturan" aria-label={`Hapus ${rule.eventName || 'aturan harga'}`} disabled={busy} onClick={() => void remove(rule)}><FaTrash /></button></div></td></tr>)}
            </tbody></table></div>
            {!rules.length && <p className="dashboard-empty">Tidak ada aturan harga yang cocok.</p>}
        </div>
        <div className="pricing-editor"><label>Properti<select value={String(property._id)} onChange={(event) => { setPropertyId(event.target.value); setEditingId(null); setDraft(emptyDraft); }}>{properties.map((item) => <option value={item._id} key={item._id}>{item.title}</option>)}</select></label>
            <form className="dashboard-form" onSubmit={(event) => void save(event)}>
                <label>Nama event<input required maxLength={120} value={draft.eventName} onChange={(event) => setDraft({ ...draft, eventName: event.target.value })} placeholder="Contoh: Libur Natal" /></label>
                <label>Target harga<select value={draft.roomId} onChange={(event) => setDraft({ ...draft, roomId: event.target.value })}><option value="">Semua tipe kamar</option>{property.rooms.map((room) => <option value={room._id} key={room._id}>{room.name}</option>)}</select></label>
                <label>Mulai tanggal<input required type="date" value={draft.startsOn} onChange={(event) => setDraft({ ...draft, startsOn: event.target.value })} /></label>
                <label>Sampai tanggal<input required type="date" min={draft.startsOn} value={draft.endsOn} onChange={(event) => setDraft({ ...draft, endsOn: event.target.value })} /></label>
                <div className="pricing-input-row"><select aria-label="Jenis penyesuaian harga" value={draft.adjustmentType} onChange={(event) => setDraft({ ...draft, adjustmentType: event.target.value as Draft['adjustmentType'] })}><option value="fixed">Harga tetap / malam</option><option value="percent">Kenaikan persen</option></select><input aria-label="Nilai penyesuaian harga" required type="number" min="0" max={draft.adjustmentType === 'percent' ? 500 : undefined} value={draft.adjustmentValue} onChange={(event) => setDraft({ ...draft, adjustmentValue: event.target.value })} placeholder={draft.adjustmentType === 'percent' ? 'Contoh: 20' : 'Harga IDR'} /></div>
                <button className="dark-action" disabled={busy}>{editingId ? 'Simpan aturan' : 'Tambah aturan harga'}</button>
                {editingId && <button type="button" className="button-secondary" onClick={() => { setEditingId(null); setDraft(emptyDraft); }}>Batal edit</button>}
            </form>
            {error && <p className="rental-alert" role="alert">{error}</p>}
        </div>
    </section>;
};

export default SeasonalPriceManager;