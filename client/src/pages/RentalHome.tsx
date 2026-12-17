import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaArrowRight, FaBed, FaChevronLeft, FaChevronRight, FaMapMarkerAlt, FaUsers } from 'react-icons/fa';
import api from '../utils/axios';
import type { RentalProperty } from '../types';
import { formatRupiah } from '../utils/currency';
import { useAuth } from '../context/AuthContext';
import Pagination from '../components/Pagination';

type Search = {
    city: string;
    checkIn: string;
    checkOut: string;
    guests: string;
    categoryId: string;
    search: string;
    sort: string;
    page: number;
    pageSize: number;
};

type PageResult = {
    items: RentalProperty[];
    total: number;
    page: number;
    pageSize: number;
    pageCount: number;
};

type Category = { _id: number | string; name: string };
const fallbackImage = 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=80';
const slides = [
    { image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1600&q=85', eyebrow: 'RUANG UNTUK PERJALANANMU', title: <>Temukan tempat yang terasa seperti <em>rumah.</em></>, caption: 'Lebih dekat dengan yang kamu cari.' },
    { image: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1600&q=85', eyebrow: 'PILIH TANGGALMU', title: <>Harga yang pas untuk setiap <em>rencana.</em></>, caption: 'Bandingkan harga menginap, malam demi malam.' },
    { image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=85', eyebrow: 'ISTIRAHAT DENGAN CARAmu', title: <>Temukan ruang untuk <em>singgah.</em></>, caption: 'Penginapan pilihan di kota tujuanmu.' }
];

const RentalHome = () => {
    const { user } = useAuth();
    const [city, setCity] = useState('');
    const [checkIn, setCheckIn] = useState('');
    const [checkOut, setCheckOut] = useState('');
    const [guests, setGuests] = useState('1');
    const [nameInput, setNameInput] = useState('');
    const [categories, setCategories] = useState<Category[]>([]);
    const [result, setResult] = useState<PageResult>({ items: [], total: 0, page: 1, pageSize: 9, pageCount: 0 });
    const [query, setQuery] = useState<Search>({
        city: '',
        checkIn: '',
        checkOut: '',
        guests: '1',
        categoryId: '',
        search: '',
        sort: 'price_asc',
        page: 1,
        pageSize: 9
    });
    const [slide, setSlide] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const timer = window.setInterval(() => setSlide((current) => (current + 1) % slides.length), 7000);
        return () => window.clearInterval(timer);
    }, []);

    useEffect(() => {
        api.get('/categories')
            .then(({ data }) => {
                setCategories(data);
            })
            .catch(() => {
                setCategories([]);
            });
    }, []);

    useEffect(() => {
        let cancelled = false;

        const loadProperties = async () => {
            try {
                const response = await api.get('/properties', { params: query });
                if (!cancelled) {
                    setResult(response.data);
                }
            } catch (caught) {
                if (!cancelled) {
                    setError(caught.response?.data?.message || 'Properti belum dapat dimuat.');
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        void loadProperties();
        return () => { cancelled = true; };
    }, [query]);

    const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setQuery((current) => {
            return {
                ...current,
                city,
                checkIn,
                checkOut,
                guests,
                page: 1
            };
        });
        document.getElementById('stays')?.scrollIntoView({ behavior: 'smooth' });
    };

    const applyNameFilter = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setQuery((current) => {
            return {
                ...current,
                search: nameInput.trim(),
                page: 1
            };
        });
    };

    const changeSort = (sort: string) => {
        setQuery((current) => {
            return {
                ...current,
                sort,
                page: 1
            };
        });
    };

    const changeSlide = (direction: number) => {
        setSlide((current) => (current + slides.length + direction) % slides.length);
    };

    const changeCheckIn = (newCheckIn: string) => {
        setCheckIn(newCheckIn);
        if (checkOut && newCheckIn >= checkOut) {
            setCheckOut('');
        }
    };

    const changePage = (page: number) => {
        setQuery((current) => {
            return { ...current, page };
        });
    };

    const changeCategory = (categoryId: string) => {
        setQuery((current) => {
            return { ...current, categoryId, page: 1 };
        });
    };

    const activeSlide = slides[slide];

    return (
        <div className="rental-home">
            <section className="rental-hero">
                <div className="rental-hero-copy" key={`copy-${slide}`}>
                    <span className="rental-kicker"><span /> {activeSlide.eyebrow}</span>
                    <h1>{activeSlide.title}</h1>
                    <p>Penginapan pilihan, harga yang jelas, dan ruang untuk menikmati kota dengan caramu sendiri.</p>
                    <a className="hero-text-link" href="#stays">Jelajahi penginapan <FaArrowRight /></a>
                </div>
                <div className="rental-hero-photo" style={{ backgroundImage: `url(${activeSlide.image})` }}>
                    <div className="hero-photo-caption"><span>Tempat menginap pilihan</span><strong>{activeSlide.caption}</strong></div>
                    <div className="hero-carousel-controls">
                        <button onClick={() => changeSlide(-1)} aria-label="Slide sebelumnya"><FaChevronLeft /></button>
                        <span>{slide + 1} / {slides.length}</span>
                        <button onClick={() => changeSlide(1)} aria-label="Slide berikutnya"><FaChevronRight /></button>
                    </div>
                </div>
            </section>

            <form className="stay-search" onSubmit={submitSearch}>
                <label className="search-field search-destination"><span><FaMapMarkerAlt /> DESTINASI</span><select value={city} onChange={(event) => setCity(event.target.value)}><option value="">Pilih kota tujuan</option>{['Jakarta', 'Bandung', 'Yogyakarta', 'Bali', 'Surabaya', 'Lombok', 'Malang', 'Semarang'].map((name) => <option value={name} key={name}>{name}</option>)}</select></label>
                <label className="search-field">
                    <span>CHECK-IN</span>
                    <input
                        type="date"
                        min={new Date().toISOString().slice(0, 10)}
                        value={checkIn}
                        onChange={(event) => changeCheckIn(event.target.value)}
                    />
                </label>
                <label className="search-field"><span>CHECK-OUT</span><input type="date" min={checkIn || new Date().toISOString().slice(0, 10)} value={checkOut} onChange={(event) => setCheckOut(event.target.value)} /></label>
                <label className="search-field search-guests"><span><FaUsers /> TAMU</span><input type="number" min="1" max="9999" required value={guests} onChange={(event) => setGuests(event.target.value)} /></label>
                <button className="search-submit" type="submit" aria-label="Cari penginapan"><FaArrowRight /></button>
            </form>

            <section id="stays" className="stay-list-section">
                <div className="stay-section-heading"><div><span className="rental-kicker">PILIHAN PENGINAPAN · {result.total} HASIL</span><h2>Ruang untuk singgah, bekerja, atau berlibur.</h2></div></div>
                <div className="catalog-controls"><form className="catalog-name-filter" onSubmit={applyNameFilter}><input aria-label="Cari nama properti" placeholder="Cari nama properti" value={nameInput} onChange={(event) => setNameInput(event.target.value)} /><button type="submit">Cari</button></form>                <label>
                    Kategori
                    <select value={query.categoryId} onChange={(event) => changeCategory(event.target.value)}>
                        <option value="">Semua kategori</option>
                        {categories.map((category) => (
                            <option key={category._id} value={category._id}>{category.name}</option>
                        ))}
                    </select>
                </label>
                <label>
                    Urutkan
                    <select value={query.sort} onChange={(event) => changeSort(event.target.value)}>
                        <option value="price_asc">Harga terendah</option>
                        <option value="price_desc">Harga tertinggi</option>
                        <option value="name_asc">Nama A–Z</option>
                        <option value="name_desc">Nama Z–A</option>
                    </select>
                </label>
            </div>
                {error && <p className="rental-alert" role="alert">{error}</p>}
                {loading ? <div className="stay-grid">{[1, 2, 3].map((item) => <div className="stay-skeleton" key={item} />)}</div> : result.items.length ? <div className="stay-grid">{result.items.map((property) => <Link to={`/properties/${property._id}`} key={property._id} className="stay-card"><div className="stay-card-image"><img src={property.image || fallbackImage} alt={property.title} loading="lazy" /><span className="stay-type">{property.category || property.propertyType}</span>{property.isAvailable === false && <span className="stay-availability">Tanggal ini penuh</span>}</div><div className="stay-card-content"><div className="stay-card-location">{property.city} <span>·</span> {property.address}</div><h3>{property.title}</h3><div className="stay-card-meta"><span><FaUsers /> Sampai {property.guestCapacity} tamu</span></div><div className="stay-card-price"><strong>{formatRupiah(Number(property.startingPrice ?? property.basePrice))}</strong><span> / malam</span><FaArrowRight /></div></div></Link>)}</div> : <div className="empty-stays"><span className="empty-stays-mark"><FaBed /></span><h3>Belum ada penginapan di pencarian ini</h3><p>Coba ubah kota, tanggal, atau filter kategori.</p>{!user && <Link className="outline-link" to="/register/tenant">Daftar sebagai tenant <FaArrowRight /></Link>}</div>}
                {!loading && <Pagination page={query.page} pageCount={result.pageCount} onChange={changePage} />}
            </section>
            {!user && <section className="tenant-banner"><div><span className="rental-kicker">PUNYA TEMPAT UNTUK DISEWAKAN?</span><h2>Jadikan ruangmu bagian dari perjalanan seseorang.</h2></div><Link to="/register/tenant">Mulai kelola properti <FaArrowRight /></Link></section>}
        </div>
    );
};

export default RentalHome;
