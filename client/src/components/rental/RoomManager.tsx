import { useState } from 'react';
import { FaEdit, FaTrash } from 'react-icons/fa';
import api from '../../utils/axios';
import type { PropertyRoom } from '../../types';
import PhotoEditor from './PhotoEditor';
import PhotoGallery from './PhotoGallery';
import RoomAvailability from './RoomAvailability';

type RoomDraft = {
    name: string;
    description: string;
    capacity: string;
    totalUnits: string;
    basePrice: string;
    images: string[];
};

const blankRoom = (): RoomDraft => {
    return {
        name: '',
        description: '',
        capacity: '2',
        totalUnits: '1',
        basePrice: '0',
        images: []
    };
};

const toDraft = (room: PropertyRoom): RoomDraft => {
    return {
        name: room.name,
        description: room.description || '',
        capacity: String(room.capacity),
        totalUnits: String(room.totalUnits),
        basePrice: String(room.basePrice),
        images: room.images || []
    };
};

const roomBody = (room: RoomDraft) => {
    return {
        ...room,
        capacity: Number(room.capacity),
        totalUnits: Number(room.totalUnits),
        basePrice: Number(room.basePrice)
    };
};

const RoomManager = ({ propertyId, rooms, onReload }: { propertyId: string | number; rooms: PropertyRoom[]; onReload: () => Promise<void> }) => {
    const [editing, setEditing] = useState<string | null>(null);
    const [draft, setDraft] = useState<RoomDraft>(blankRoom);
    const [newRoom, setNewRoom] = useState<RoomDraft>(blankRoom);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const addRoom = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setBusy(true);
        setError('');

        try {
            await api.post(`/properties/${propertyId}/rooms`, roomBody(newRoom));
            setNewRoom(blankRoom());
            await onReload();
        } catch (caught) {
            setError(caught.response?.data?.message || 'Kamar gagal ditambahkan.');
        } finally {
            setBusy(false);
        }
    };

    const saveRoom = async (event: React.FormEvent<HTMLFormElement>, roomId: string | number) => {
        event.preventDefault();
        setBusy(true);
        setError('');

        try {
            await api.put(`/properties/${propertyId}/rooms/${roomId}`, roomBody(draft));
            setEditing(null);
            await onReload();
        } catch (caught) {
            setError(caught.response?.data?.message || 'Kamar gagal diperbarui.');
        } finally {
            setBusy(false);
        }
    };

    const removeRoom = async (room: PropertyRoom) => {
        if (!window.confirm(`Hapus tipe kamar “${room.name}”?`)) return;
        setBusy(true);
        setError('');

        try {
            await api.delete(`/properties/${propertyId}/rooms/${room._id}`);
            await onReload();
        } catch (caught) {
            setError(caught.response?.data?.message || 'Kamar tidak dapat dihapus.');
        } finally {
            setBusy(false);
        }
    };

    const fields = (value: RoomDraft, setValue: (room: RoomDraft) => void) => {
        return (
            <>
                <label>
                    Nama tipe kamar
                    <input
                        required
                        maxLength={100}
                        value={value.name}
                        onChange={(event) => setValue({ ...value, name: event.target.value })}
                    />
                </label>
                <label>
                    Kapasitas tamu
                    <input
                        required
                        type="number"
                        min="1"
                        max="9999"
                        value={value.capacity}
                        onChange={(event) => setValue({ ...value, capacity: event.target.value })}
                    />
                </label>
                <label>
                    Harga / malam (Rp)
                    <input
                        required
                        type="number"
                        min="0"
                        value={value.basePrice}
                        onChange={(event) => setValue({ ...value, basePrice: event.target.value })}
                    />
                </label>
                <label>
                    Jumlah unit
                    <input
                        required
                        type="number"
                        min="1"
                        max="1000"
                        value={value.totalUnits}
                        onChange={(event) => setValue({ ...value, totalUnits: event.target.value })}
                    />
                </label>
                <label className="room-description">
                    Deskripsi kamar
                    <textarea
                        required
                        maxLength={1000}
                        rows={2}
                        value={value.description}
                        onChange={(event) => setValue({ ...value, description: event.target.value })}
                    />
                </label>
                <PhotoEditor
                    label="Foto kamar"
                    images={value.images}
                    onChange={(images) => setValue({ ...value, images })}
                    onError={setError}
                />
            </>
        );
    };

    return <div className="room-management"><h4>Kamar dan ketersediaan</h4>
        {rooms.map((room) => <div className="room-management-item" key={room._id}>
            {editing === String(room._id) ? <form className="room-edit-grid" onSubmit={(event) => void saveRoom(event, room._id)}>{fields(draft, setDraft)}<div className="form-actions"><button className="approve-action" disabled={busy}>Simpan</button><button type="button" onClick={() => setEditing(null)}>Batal</button></div></form> : <div className="room-management-summary"><span><strong>{room.name}</strong><small>{room.capacity} tamu · {room.totalUnits} unit · Rp {Number(room.basePrice).toLocaleString('id-ID')} / malam · {(room.images || []).length} foto</small></span><button aria-label={`Ubah ${room.name}`} title="Ubah kamar" onClick={() => { setEditing(String(room._id)); setDraft(toDraft(room)); setError(''); }}><FaEdit /></button><button aria-label={`Hapus ${room.name}`} title="Hapus kamar" disabled={busy} onClick={() => void removeRoom(room)}><FaTrash /></button></div>}
            {editing !== String(room._id) && <PhotoGallery className="tenant-room-gallery" label={`kamar ${room.name}`} images={room.images || []} />}
            <RoomAvailability propertyId={propertyId} roomId={room._id} onReload={onReload} />
        </div>)}
        <form className="add-room-inline" onSubmit={(event) => void addRoom(event)}><h5>Tambah tipe kamar</h5>{fields(newRoom, setNewRoom)}<button className="dark-action" disabled={busy}>Tambah kamar</button></form>
        {error && <p className="rental-alert" role="alert">{error}</p>}
    </div>;
};

export default RoomManager;