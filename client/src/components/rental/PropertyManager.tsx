import { useState } from 'react';
import { FaArrowRight, FaEdit, FaPlus, FaTrash } from 'react-icons/fa';
import api from '../../utils/axios';
import type { PropertyRoom, RentalProperty } from '../../types';
import RoomManager from './RoomManager';
import PhotoEditor from './PhotoEditor';
import Pagination from '../Pagination';

type Category = { _id: number | string; name: string };
type PropertyRow = RentalProperty & { rooms: PropertyRoom[] };
type FormState = { title: string; categoryId: string; city: string; address: string; description: string; guestCapacity: string; basePrice: string; images: string[]; amenities: string };
const blankForm: FormState = { title: '', categoryId: '', city: '', address: '', description: '', guestCapacity: '2', basePrice: '', images: [], amenities: '' };

const PropertyManager = ({ properties, categories, onReload }: { properties: PropertyRow[]; categories: Category[]; onReload: () => Promise<void> }) => {
    const [form, setForm] = useState(blankForm);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [showForm, setShowForm] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [page, setPage] = useState(1);
    const pageSize = 6;
    const pageCount = Math.ceil(properties.length / pageSize);
    const currentPage = Math.min(page, Math.max(1, pageCount));
    const visibleProperties = properties.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    const openEditor = (property?: PropertyRow) => {
        if (property) {
            let images = property.images || [];
            if (images.length === 0 && property.image) {
                images = [property.image];
            }

            setEditingId(String(property._id));
            setForm({
                title: property.title,
                categoryId: String(property.categoryId || ''),
                city: property.city,
                address: property.address,
                description: property.description,
                guestCapacity: String(property.guestCapacity),
                basePrice: String(property.basePrice),
                images,
                amenities: (property.amenities || []).join(', ')
            });
        } else {
            setEditingId(null);
            setForm({
                ...blankForm,
                categoryId: String(categories[0]?._id || '')
            });
        }

        setShowForm(true);
        setError('');
    };

    const save = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setBusy(true);
        setError('');

        if (form.images.length === 0) {
            setError('Properti memerlukan setidaknya satu foto.');
            setBusy(false);
            return;
        }

        const selectedCategory = categories.find((category) => {
            return String(category._id) === form.categoryId;
        });
        const amenities: string[] = [];
        for (const item of form.amenities.split(',')) {
            const amenity = item.trim();
            if (amenity) {
                amenities.push(amenity);
            }
        }

        const body = {
            ...form,
            propertyType: selectedCategory?.name,
            guestCapacity: Number(form.guestCapacity),
            basePrice: Number(form.basePrice),
            amenities
        };

        try {
            const original = properties.find((property) => String(property._id) === editingId);
            const unchangedLegacyPhoto = original && form.images.length === 1 && form.images[0] === original.image && form.images[0].length > 4_000_000;

            if (editingId) {
                if (unchangedLegacyPhoto) {
                    const { images, ...otherFields } = body;
                    await api.put(`/properties/${editingId}`, otherFields);
                } else {
                    await api.put(`/properties/${editingId}`, body);
                }
            } else {
                const defaultRoom = {
                    name: 'Kamar standar',
                    description: form.description,
                    capacity: Number(form.guestCapacity),
                    totalUnits: 1,
                    basePrice: Number(form.basePrice)
                };
                await api.post('/properties', { ...body, rooms: [defaultRoom] });
            }

            setShowForm(false);
            await onReload();
        } catch (caught) {
            setError(caught.response?.data?.message || 'Properti belum dapat disimpan.');
        } finally {
            setBusy(false);
        }
    };

    const remove = async (property: PropertyRow) => {
        if (!window.confirm(`Hapus properti “${property.title}”?`)) return;
        setBusy(true);
        setError('');

        try {
            await api.delete(`/properties/${property._id}`);
            await onReload();
        } catch (caught) {
            setError(caught.response?.data?.message || 'Properti tidak dapat dihapus.');
        } finally {
            setBusy(false);
        }
    };

    const toggle = async (property: PropertyRow) => {
        setBusy(true);
        setError('');

        try {
            await api.put(`/properties/${property._id}`, { isActive: !property.isActive });
            await onReload();
        } catch (caught) {
            setError(caught.response?.data?.message || 'Status listing gagal diperbarui.');
        } finally {
            setBusy(false);
        }
    };

    return <section className="dashboard-section"><div className="dashboard-section-heading"><div><span className="rental-kicker">INVENTARIS</span><h2>Properti kamu</h2></div><button className="dark-action" onClick={() => openEditor()}><FaPlus /> Tambah properti</button></div>
        {showForm && <form className="dashboard-form property-create-form" onSubmit={(event) => void save(event)}><h3>{editingId ? 'Perbarui properti' : 'Daftarkan penginapan'}</h3><div className="dashboard-form-grid">
            <label>Nama properti<input required maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
            <label>Kategori<select required value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}><option value="">Pilih kategori</option>{categories.map((category) => <option value={category._id} key={category._id}>{category.name}</option>)}</select></label>
            <label>Kota<input required maxLength={80} value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></label>
            <label>Alamat<input required maxLength={200} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label>
            <label>Kapasitas tamu<input type="number" min="1" max="9999" required value={form.guestCapacity} onChange={(event) => setForm({ ...form, guestCapacity: event.target.value })} /></label>
            <label>Harga dasar / malam<input type="number" min="0" required value={form.basePrice} onChange={(event) => setForm({ ...form, basePrice: event.target.value })} /></label>
            <PhotoEditor label="Foto properti" images={form.images} onChange={(images) => setForm((current) => ({ ...current, images }))} onError={setError} />
            <label className="field-span">Fasilitas, pisahkan dengan koma<input maxLength={500} value={form.amenities} onChange={(event) => setForm({ ...form, amenities: event.target.value })} /></label>
            <label className="field-span">Deskripsi<textarea required rows={3} maxLength={3000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        </div><div className="form-actions"><button className="dark-action" disabled={busy || categories.length === 0}>{busy ? 'Menyimpan…' : 'Simpan properti'}</button><button type="button" className="button-secondary" onClick={() => setShowForm(false)}>Batal</button></div>{error && <p className="rental-alert">{error}</p>}</form>}
        {!categories.length && <p className="dashboard-empty">Buat kategori terlebih dahulu sebelum menambahkan properti.</p>}
        <div className="managed-properties">{visibleProperties.map((property) => <article key={property._id} className="managed-property"><img src={property.image || 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=400&q=75'} alt="" /><div><span>{property.city} · {property.category || property.propertyType}</span><h3>{property.title}</h3><p>{property.rooms.length} tipe kamar · {property.isActive ? 'Aktif' : 'Nonaktif'}</p><p>{Number(property.guestCapacity)} tamu · Mulai {Number(property.basePrice).toLocaleString('id-ID')}</p></div><div className="property-actions"><button aria-label={`Edit ${property.title}`} onClick={() => openEditor(property)}><FaEdit /></button><button aria-label={`Hapus ${property.title}`} disabled={busy} onClick={() => void remove(property)}><FaTrash /></button><button className="property-toggle" disabled={busy} onClick={() => void toggle(property)}>{property.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button><a href={`/properties/${property._id}`} aria-label={`Lihat ${property.title}`}><FaArrowRight /></a></div><RoomManager propertyId={property._id} rooms={property.rooms} onReload={onReload} /></article>)}</div>
        <Pagination page={currentPage} pageCount={pageCount} onChange={setPage} />
    </section>;
};

export default PropertyManager;