import { useEffect, useState } from 'react';
import { FaPen, FaPlus, FaTrash } from 'react-icons/fa';
import api from '../../utils/axios';

type Category = { _id: number | string; name: string };
const defaultSuggestions = ['Hotel', 'Villa', 'Apartemen', 'Homestay', 'Guest house', 'Resort', 'Hostel'];
const CategoryManager = ({ categories, onChange }: { categories: Category[]; onChange: (items: Category[]) => void }) => {
    const [name, setName] = useState('');
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingName, setEditingName] = useState('');
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let active = true;

        const loadSuggestions = async () => {
            try {
                const response = await api.get('/categories');
                if (!active) return;

                const names: string[] = [];
                for (const category of response.data) {
                    names.push(category.name);
                }
                setSuggestions(names);
            } catch {
                if (active) {
                    setError('Daftar kategori saran belum dapat dimuat.');
                }
            }
        };

        void loadSuggestions();
        return () => { active = false; };
    }, []);

    const options: string[] = [];
    const allNames = [
        ...suggestions,
        ...categories.map((category) => category.name),
        ...defaultSuggestions
    ];

    for (const value of allNames) {
        let alreadyAdded = false;
        for (const option of options) {
            if (option.toLowerCase() === value.toLowerCase()) {
                alreadyAdded = true;
                break;
            }
        }
        if (!alreadyAdded) {
            options.push(value);
        }
    }

    options.sort((first, second) => first.localeCompare(second));

    const add = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        setMessage('');

        try {
            const response = await api.post('/categories', { name });
            const data = response.data;
            const nextCategories: Category[] = [];

            for (const category of categories) {
                if (String(category._id) !== String(data._id)) {
                    nextCategories.push(category);
                }
            }
            nextCategories.push(data);
            nextCategories.sort((first, second) => first.name.localeCompare(second.name));
            onChange(nextCategories);

            const status = response.status;
            setMessage(status === 200 ? `Kategori ${data.name} sudah ada.` : `Kategori ${data.name} ditambahkan.`);
            setName('');
        } catch (caught) {
            setError(caught.response?.data?.message || 'Kategori gagal ditambahkan.');
        } finally {
            setBusy(false);
        }
    };

    const save = async (category: Category) => {
        const value = editingName;
        if (!value.trim()) return;

        setBusy(true);
        setError('');

        try {
            const response = await api.put(`/categories/${category._id}`, { name: value });
            const updatedCategories: Category[] = [];
            for (const item of categories) {
                if (item._id === category._id) {
                    updatedCategories.push(response.data);
                } else {
                    updatedCategories.push(item);
                }
            }
            onChange(updatedCategories);
            setEditingId(null);
        } catch (caught) {
            setError(caught.response?.data?.message || 'Kategori gagal diperbarui.');
        } finally {
            setBusy(false);
        }
    };

    const remove = async (category: Category) => {
        if (!window.confirm(`Hapus kategori “${category.name}”? Properti terkait akan kehilangan kategori.`)) return;
        setBusy(true);
        setError('');

        try {
            await api.delete(`/categories/${category._id}`);
            const remainingCategories: Category[] = [];
            for (const item of categories) {
                if (item._id !== category._id) {
                    remainingCategories.push(item);
                }
            }
            onChange(remainingCategories);
        } catch (caught) {
            setError(caught.response?.data?.message || 'Kategori gagal dihapus.');
        } finally {
            setBusy(false);
        }
    };

    return <section className="dashboard-section category-manager"><div className="dashboard-section-heading"><div><span className="rental-kicker">PENGELOMPOKAN</span><h2>Kategori properti</h2></div></div><form className="category-create" onSubmit={(event) => void add(event)}><input required maxLength={60} list="category-suggestions" aria-label="Nama kategori" value={name} onChange={(event) => { setName(event.target.value); setMessage(''); }} placeholder="Pilih atau ketik nama kategori" /><datalist id="category-suggestions">{options.map((option) => <option value={option} key={option} />)}</datalist><button className="dark-action" disabled={busy}><FaPlus /> Tambah</button></form>{categories.map((category) => <div className="category-row" key={category._id}>{editingId === String(category._id) ? <><input autoFocus maxLength={60} list="category-suggestions" aria-label={`Nama kategori ${category.name}`} value={editingName} onChange={(event) => setEditingName(event.target.value)} /><button className="approve-action" disabled={busy} onClick={() => void save(category)}>Simpan</button><button className="reject-action" disabled={busy} onClick={() => setEditingId(null)}>Batal</button></> : <><span>{category.name}</span><button aria-label={`Ubah ${category.name}`} onClick={() => { setEditingId(String(category._id)); setEditingName(category.name); setError(''); setMessage(''); }}><FaPen /></button><button aria-label={`Hapus ${category.name}`} disabled={busy} onClick={() => void remove(category)}><FaTrash /></button></>}</div>)}{message && <p className="rental-success" role="status">{message}</p>}{error && <p className="rental-alert" role="alert">{error}</p>}</section>;
};

export default CategoryManager;
