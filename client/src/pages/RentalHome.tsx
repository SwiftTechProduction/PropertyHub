import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { FaArrowRight, FaChevronLeft, FaChevronRight, FaMapMarkerAlt, FaStar, FaUsers } from 'react-icons/fa';

type Property = {
    id: number;
    title: string;
    city: string;
    address: string;
    category: string;
    image: string;
    guestCapacity: number;
    rating: number;
    reviewCount: number;
    price: number;
};

const slides = [
    { image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1600&q=85', eyebrow: 'RUANG UNTUK PERJALANANMU', title: <>Temukan tempat yang terasa seperti <em>rumah.</em></>, caption: 'Lebih dekat dengan yang kamu cari.' },
    { image: 'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1600&q=85', eyebrow: 'PILIH TANGGALMU', title: <>Harga yang pas untuk setiap <em>rencana.</em></>, caption: 'Bandingkan harga menginap, malam demi malam.' },
    { image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=85', eyebrow: 'ISTIRAHAT DENGAN CARAmu', title: <>Temukan ruang untuk <em>singgah.</em></>, caption: 'Penginapan pilihan di kota tujuanmu.' },
];

const properties: Property[] = [
    { id: 1, title: 'Sora House Bandung', city: 'Bandung', address: 'Dago Pakar', category: 'Villa', image: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=900&q=80', guestCapacity: 6, rating: 4.9, reviewCount: 128, price: 2450000 },
    { id: 2, title: 'The Kayana Residence', city: 'Jakarta', address: 'Menteng', category: 'Apartemen', image: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=900&q=80', guestCapacity: 4, rating: 4.8, reviewCount: 96, price: 1850000 },
    { id: 3, title: 'Nusa Tropic Retreat', city: 'Bali', address: 'Ubud', category: 'Villa', image: 'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=900&q=80', guestCapacity: 8, rating: 4.9, reviewCount: 204, price: 3200000 },
    { id: 4, title: 'Joglo Garden Inn', city: 'Yogyakarta', address: 'Kotagede', category: 'Hotel', image: 'https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=900&q=80', guestCapacity: 3, rating: 4.7, reviewCount: 84, price: 980000 },
    { id: 5, title: 'Lombok Breeze Villa', city: 'Lombok', address: 'Senggigi', category: 'Villa', image: 'https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=900&q=80', guestCapacity: 5, rating: 4.8, reviewCount: 71, price: 2100000 },
    { id: 6, title: 'Surabaya Central Loft', city: 'Surabaya', address: 'Gubeng', category: 'Apartemen', image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80', guestCapacity: 4, rating: 4.6, reviewCount: 63, price: 1250000 },
];

const formatRupiah = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);

const RentalHome = () => {
    const [city, setCity] = useState('');
    const [checkIn, setCheckIn] = useState('');
    const [duration, setDuration] = useState('1');
    const [guests, setGuests] = useState('1');
    const [category, setCategory] = useState('');
    const [search, setSearch] = useState('');
    const [slide, setSlide] = useState(0);

    useEffect(() => {
        const timer = window.setInterval(() => setSlide((current) => (current + 1) % slides.length), 7000);
        return () => window.clearInterval(timer);
    }, []);

    const submitSearch = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        document.getElementById('stays')?.scrollIntoView({ behavior: 'smooth' });
    };

    const filteredProperties = properties.filter((property) =>
        (!city || property.city === city) &&
        (!category || property.category === category) &&
        (!search || property.title.toLowerCase().includes(search.toLowerCase())) &&
        property.guestCapacity >= Number(guests),
    );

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
                        <button type="button" onClick={() => setSlide((slide + slides.length - 1) % slides.length)} aria-label="Slide sebelumnya"><FaChevronLeft /></button>
                        <span>{slide + 1} / {slides.length}</span>
                        <button type="button" onClick={() => setSlide((slide + 1) % slides.length)} aria-label="Slide berikutnya"><FaChevronRight /></button>
                    </div>
                </div>
            </section>

            <form className="stay-search" onSubmit={submitSearch}>
                <label className="search-field search-destination">
                    <span><FaMapMarkerAlt /> KOTA TUJUAN</span>
                    <select value={city} onChange={(event) => setCity(event.target.value)}>
                        <option value="">Pilih kota tujuan</option>
                        {['Jakarta', 'Bandung', 'Yogyakarta', 'Bali', 'Surabaya', 'Lombok', 'Malang', 'Semarang'].map((name) => <option value={name} key={name}>{name}</option>)}
                    </select>
                </label>
                <label className="search-field">
                    <span>TANGGAL BERANGKAT</span>
                    <input type="date" min={new Date().toISOString().slice(0, 10)} value={checkIn} onChange={(event) => setCheckIn(event.target.value)} />
                </label>
                <label className="search-field">
                    <span>DURASI</span>
                    <select value={duration} onChange={(event) => setDuration(event.target.value)}>
                        {[1, 2, 3, 4, 5, 7, 14].map((night) => <option value={night} key={night}>{night} malam</option>)}
                    </select>
                </label>
                <label className="search-field search-guests">
                    <span><FaUsers /> TAMU</span>
                    <input type="number" min="1" max="12" value={guests} onChange={(event) => setGuests(event.target.value)} />
                </label>
                <button className="search-submit" type="submit" aria-label="Cari penginapan"><FaArrowRight /></button>
            </form>

            <section id="stays" className="stay-list-section">
                <div className="stay-section-heading">
                    <div>
                        <span className="rental-kicker">PILIHAN PENGINAPAN · {filteredProperties.length} HASIL</span>
                        <h2>Ruang untuk singgah, bekerja, atau berlibur.</h2>
                    </div>
                </div>
                <div className="catalog-controls">
                    <form className="catalog-name-filter" onSubmit={(event) => event.preventDefault()}>
                        <input aria-label="Cari nama properti" placeholder="Cari nama properti" value={search} onChange={(event) => setSearch(event.target.value)} />
                    </form>
                    <label>Kategori
                        <select value={category} onChange={(event) => setCategory(event.target.value)}>
                            <option value="">Semua kategori</option>
                            <option value="Villa">Villa</option>
                            <option value="Apartemen">Apartemen</option>
                            <option value="Hotel">Hotel</option>
                        </select>
                    </label>
                </div>

                {filteredProperties.length ? (
                    <div className="stay-grid">
                        {filteredProperties.map((property) => (
                            <article className="stay-card" key={property.id}>
                                <div className="stay-card-image">
                                    <img src={property.image} alt={property.title} loading="lazy" />
                                    <span className="stay-type">{property.category}</span>
                                </div>
                                <div className="stay-card-content">
                                    <div className="stay-card-location">{property.city} <span>·</span> {property.address}</div>
                                    <h3>{property.title}</h3>
                                    <div className="stay-card-meta">
                                        <span><FaUsers /> Sampai {property.guestCapacity} tamu</span>
                                        <span className="stay-rating"><FaStar /> {property.rating.toFixed(1)} ({property.reviewCount})</span>
                                    </div>
                                    <div className="stay-card-price">
                                        <strong>{formatRupiah(property.price)}</strong><span> / malam</span><FaArrowRight />
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                ) : (
                    <div className="empty-stays">
                        <h3>Belum ada penginapan yang cocok</h3>
                        <p>Coba ubah kota, kategori, nama, atau jumlah tamu.</p>
                    </div>
                )}
            </section>

            <section id="tentang" className="tenant-banner">
                <div>
                    <span className="rental-kicker">TENTANG PROPERTYHUB</span>
                    <h2>Temukan penginapan yang sesuai untuk perjalananmu.</h2>
                </div>
                <a href="#stays">Lihat penginapan <FaArrowRight /></a>
            </section>
        </div>
    );
};

export default RentalHome;
