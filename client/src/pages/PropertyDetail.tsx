import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FaArrowLeft, FaArrowRight, FaCheck, FaChevronLeft, FaChevronRight, FaMapMarkerAlt, FaUsers } from 'react-icons/fa';
import api from '../utils/axios';
import type { PropertyRoom, RentalProperty } from '../types';
import { formatRupiah } from '../utils/currency';
import PhotoGallery from '../components/rental/PhotoGallery';
import { useAuth } from '../context/AuthContext';

type CalendarDay = { date: string; price: number; isAvailable: boolean; availableUnits: number };
type PropertyDetailData = RentalProperty & { rooms: PropertyRoom[] };
const tomorrow = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const indonesiaToday = () => {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const value = (type: string) => parts.find((part) => part.type === type)?.value;
    return `${value('year')}-${value('month')}-${value('day')}`;
};

const countNights = (checkIn: string, checkOut: string) => {
    const start = Date.parse(`${checkIn}T00:00:00Z`);
    const end = Date.parse(`${checkOut}T00:00:00Z`);
    return Math.max(1, Math.round((end - start) / 86_400_000));
};

const PropertyDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [booking, setBooking] = useState(false);
    const today = indonesiaToday();
    const [checkIn, setCheckIn] = useState(today);
    const [checkOut, setCheckOut] = useState(tomorrow(today));
    const [selectingCheckout, setSelectingCheckout] = useState(false);
    const [guests, setGuests] = useState('2');
    const [property, setProperty] = useState<PropertyDetailData | null>(null);
    const [calendarDays, setCalendarDays] = useState<CalendarDay[]>([]);
    const [calendarMonth, setCalendarMonth] = useState(today.slice(0, 7));
    const [loading, setLoading] = useState(true);
    const [quoteLoading, setQuoteLoading] = useState(true);
    const [quoteReady, setQuoteReady] = useState(false);
    const [calendarLoading, setCalendarLoading] = useState(true);
    const [calendarError, setCalendarError] = useState('');
    const [error, setError] = useState('');
    const guestCount = Number(guests);
    const validGuests = property !== null
        && Number.isInteger(guestCount)
        && guestCount >= 1
        && guestCount <= Number(property.guestCapacity);

    useEffect(() => {
        let cancelled = false;
        setQuoteReady(false);
        if (!checkOut) {
            setQuoteLoading(false);
            return;
        }

        setQuoteLoading(true);

        const loadProperty = async () => {
            try {
                const response = await api.get(`/properties/${id}`, {
                    params: { checkIn, checkOut }
                });
                if (cancelled) return;

                setProperty(response.data);
                setQuoteReady(true);
                setGuests((currentGuests) => {
                    if (Number(currentGuests) > Number(response.data.guestCapacity)) {
                        return String(response.data.guestCapacity);
                    }
                    return currentGuests;
                });
            } catch (caught) {
                if (!cancelled) {
                    setError(caught.response?.data?.message || 'Detail penginapan belum dapat dimuat.');
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                    setQuoteLoading(false);
                }
            }
        };

        void loadProperty();
        return () => { cancelled = true; };
    }, [id, checkIn, checkOut]);

    useEffect(() => {
        let cancelled = false;
        if (!validGuests) {
            setCalendarDays([]);
            setCalendarLoading(false);
            return;
        }

        setCalendarLoading(true);
        setCalendarError('');
        setCalendarDays([]);

        const loadCalendar = async () => {
            try {
                const response = await api.get(`/properties/${id}/calendar`, {
                    params: { month: calendarMonth, guests }
                });
                if (!cancelled) {
                    setCalendarDays(response.data);
                }
            } catch {
                if (!cancelled) {
                    setCalendarError('Kalender belum dapat dimuat.');
                }
            } finally {
                if (!cancelled) {
                    setCalendarLoading(false);
                }
            }
        };

        void loadCalendar();
        return () => { cancelled = true; };
    }, [id, calendarMonth, guests, validGuests]);

    let nights = 0;
    if (checkOut) {
        nights = countNights(checkIn, checkOut);
    }

    const estimate = (room: PropertyRoom) => {
        if (room.totalPrice !== undefined && room.totalPrice !== null) {
            return Number(room.totalPrice);
        }
        return Number(room.basePrice) * nights;
    };

    const bookRoom = async (room: PropertyRoom) => {
        if (!user) {
            navigate('/login/user', { state: { from: `/properties/${id}` } });
            return;
        }
        if (user.role !== 'user') {
            setError('Gunakan akun penyewa untuk membuat pesanan.');
            return;
        }
        setBooking(true);
        setError('');
        try {
            await api.post('/bookings', { propertyId: id, roomId: room._id, checkIn, checkOut, guests: guestCount, expectedAmount: estimate(room) });
            navigate('/dashboard');
        } catch (caught) {
            setError(caught.response?.data?.message || 'Pemesanan gagal dibuat.');
        } finally {
            setBooking(false);
        }
    };

    const selectCalendarDate = (date: string) => {
        setError('');
        setQuoteReady(false);
        if (selectingCheckout && date > checkIn) {
            setCheckOut(date);
            setSelectingCheckout(false);
            return;
        }

        if (!selectingCheckout || date <= checkIn) {
            setCheckIn(date);
            setCheckOut('');
            setSelectingCheckout(true);
        }
    };

    const renderCalendarCell = (day: CalendarDay | null, index: number) => {
        if (!day) {
            return <span className="calendar-empty" key={`empty-${index}`} />;
        }

        const isStart = day.date === checkIn;
        const isEnd = day.date === checkOut;
        const inRange = Boolean(checkOut && day.date > checkIn && day.date < checkOut);
        const canCheckout = selectingCheckout && day.date > checkIn;
        let className = 'calendar-day';

        if (!day.isAvailable && !isEnd) {
            className += ' calendar-day-unavailable';
        }
        if (isStart || isEnd) {
            className += ' calendar-day-selected';
        }
        if (isStart) {
            className += ' calendar-day-start';
        }
        if (isEnd) {
            className += ' calendar-day-end';
        }
        if (inRange) {
            className += ' calendar-day-in-range';
        }

        let dateLabel = `${day.date}`;
        if (isStart) {
            dateLabel += ', check-in';
        } else if (isEnd) {
            dateLabel += ', check-out';
        }

        if (day.isAvailable) {
            dateLabel += `, ${formatRupiah(Number(day.price))}, ${day.availableUnits} unit tersedia`;
        } else if (canCheckout || isEnd) {
            dateLabel += ', penuh, bisa check-out';
        } else {
            dateLabel += ', penuh';
        }

        let priceLabel = 'Penuh';
        if (day.isAvailable) {
            priceLabel = formatRupiah(Number(day.price));
        } else if (isEnd) {
            priceLabel = 'Check-out';
        }

        return (
            <button
                type="button"
                className={className}
                key={day.date}
                disabled={day.date < today || (!day.isAvailable && !canCheckout)}
                aria-pressed={isStart || isEnd || inRange}
                aria-label={dateLabel}
                onClick={() => selectCalendarDate(day.date)}
            >
                <span>{Number(day.date.slice(8, 10))}</span>
                <small>{priceLabel}</small>
                {day.isAvailable && <small>{day.availableUnits} unit</small>}
            </button>
        );
    };

    if (loading) return <div className="property-loading">Memuat detail penginapan…</div>;
    if (error && !property) return <div className="property-loading"><p>{error}</p><Link to="/">Kembali ke pencarian</Link></div>;
    if (!property) return null;

    return (
        <main className="property-detail-page">
            <Link to="/" className="back-link"><FaArrowLeft /> Kembali ke penginapan</Link>
            <div className="detail-title-row"><div><span className="rental-kicker">{property.category || property.propertyType} · {property.city}</span><h1>{property.title}</h1><p><FaMapMarkerAlt /> {property.address}, {property.city}</p></div></div>
            <PhotoGallery className="property-gallery" label={property.title} images={property.images?.length ? property.images : [property.image || 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=85']} />
            <div className="detail-columns">
                <section className="detail-main-column">
                    <div className="detail-intro"><div><h2>Penginapan oleh {property.tenantName}</h2><p><FaUsers /> Maksimal {property.guestCapacity} tamu</p></div><span className="tenant-avatar">{property.tenantName?.slice(0, 1) || 'P'}</span></div>
                    <p className="detail-description">{property.description || 'Tempat nyaman untuk menikmati waktu dan menjelajahi sekitar.'}</p>
                    <div className="detail-amenities"><h2>Yang tersedia</h2><div>{(property.amenities || []).map((amenity) => <span key={amenity}><FaCheck /> {amenity}</span>)}</div></div>
                    <section className="price-calendar">
                        <header><div><span className="rental-kicker">BANDINGKAN PER TANGGAL</span><h2>Harga dan ketersediaan</h2></div><div><button type="button" onClick={() => setCalendarMonth(shiftMonth(calendarMonth, -1))} aria-label="Bulan sebelumnya"><FaChevronLeft /></button><strong>{new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date(`${calendarMonth}-01T00:00:00`))}</strong><button type="button" onClick={() => setCalendarMonth(shiftMonth(calendarMonth, 1))} aria-label="Bulan berikutnya"><FaChevronRight /></button></div></header>
                        <div className="calendar-selection" aria-live="polite"><div><span>Check-in</span><strong>{formatCalendarDate(checkIn)}</strong></div><FaArrowRight aria-hidden="true" /><div><span>Check-out</span><strong>{checkOut ? formatCalendarDate(checkOut) : 'Pilih tanggal'}</strong></div></div>
                        <div className="calendar-grid calendar-weekdays">{['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((day) => <span key={day}>{day}</span>)}</div>
                        <div className="calendar-grid calendar-dates">
                            {calendarCells(calendarMonth, calendarDays).map(renderCalendarCell)}
                        </div>
                        {calendarLoading && <p role="status">Memuat kalender...</p>}{calendarError && <p role="alert">{calendarError}</p>}
                        <p>{selectingCheckout ? 'Pilih tanggal check-out.' : 'Pilih tanggal untuk memulai pilihan baru.'} Harga ditampilkan per malam sesuai aturan harga tenant.</p>
                    </section>
                    <div className="room-list"><div className="room-list-heading"><h2>Jenis kamar</h2><span>Harga menyesuaikan tanggal</span></div>
                        {property.rooms.map((room) => {
                            const available = validGuests && room.isAvailable !== false && Number(room.capacity) >= Number(guests);
                            return <article className="room-option" key={room._id}><div className="room-icon">{room.name.slice(0, 1)}</div><div className="room-copy"><h3>{room.name}</h3><p>{room.description || `Maksimal ${room.capacity} tamu · ${room.totalUnits} unit`}</p><span><FaUsers /> Kapasitas {room.capacity} orang</span>{checkOut && quoteReady && <p>{room.availableUnits ?? 0} dari {room.totalUnits} unit tersedia</p>}</div><div className="room-price"><strong>{!checkOut ? 'Pilih tanggal' : quoteLoading ? 'Menghitung...' : quoteReady ? formatRupiah(estimate(room)) : 'Harga belum tersedia'}</strong><small>{checkOut ? `${nights} malam · total` : 'Pilih tanggal check-out'}</small><span>{available ? 'Tersedia' : 'Tidak tersedia'}</span><button className="dark-action" disabled={!available || !checkOut || !quoteReady || quoteLoading || booking} onClick={() => void bookRoom(room)}>{booking ? 'Memproses...' : 'Pesan kamar'}</button></div><PhotoGallery className="room-gallery" label={`kamar ${room.name}`} images={room.images || []} /></article>;
                        })}
                    </div>
                </section>
                <aside className="stay-date-panel"><span className="rental-kicker">ATUR MASA MENGINAP</span><h2>{formatRupiah(Number(property.basePrice))}<small> / malam dari</small></h2>
                    <label>Check-in<input type="date" min={today} value={checkIn} onChange={(event) => { if (!event.target.value) return; setQuoteReady(false); setCheckIn(event.target.value); setCheckOut(''); setSelectingCheckout(true); setCalendarMonth(event.target.value.slice(0, 7)); }} /></label>
                    <label>Check-out<input type="date" min={tomorrow(checkIn)} value={checkOut} onChange={(event) => { if (event.target.value > checkIn) { setQuoteReady(false); setCheckOut(event.target.value); setSelectingCheckout(false); } }} /></label>
                    <label>Tamu<input type="number" min="1" max={property.guestCapacity} required value={guests} onChange={(event) => setGuests(event.target.value)} /></label>
                    <div className="date-panel-note"><span>{checkOut ? `${nights} malam` : 'Pilih check-out'}</span><span>Harga mengikuti tanggal dan aturan tenant</span></div>
                    {error && <p className="rental-alert" role="alert">{error}</p>}
                </aside>
            </div>
        </main>
    );
};

const shiftMonth = (month: string, offset: number) => {
    const parts = month.split('-');
    const year = Number(parts[0]);
    const monthNumber = Number(parts[1]);
    const nextMonth = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
    return nextMonth.toISOString().slice(0, 7);
};

const calendarCells = (month: string, days: CalendarDay[]) => {
    const first = new Date(`${month}-01T00:00:00`).getDay();
    const cells: (CalendarDay | null)[] = [];

    for (let emptyDay = 0; emptyDay < first; emptyDay += 1) {
        cells.push(null);
    }

    for (const day of days) {
        cells.push(day);
    }

    return cells;
};

const formatCalendarDate = (date: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

export default PropertyDetail;
