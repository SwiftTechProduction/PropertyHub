import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaArrowRight, FaBuilding, FaCalendarAlt, FaChevronDown } from 'react-icons/fa';
import api from '../utils/axios';
import { useAuth } from '../context/AuthContext';
import type { PropertyRoom, RentalProperty } from '../types';
import CategoryManager from '../components/rental/CategoryManager';
import PropertyManager from '../components/rental/PropertyManager';
import AvailabilityReport from '../components/rental/AvailabilityReport';
import SeasonalPriceManager from '../components/rental/SeasonalPriceManager';

type Category = { _id: number | string; name: string };
type PropertyRow = RentalProperty & { rooms: PropertyRoom[]; priceRules: { _id: number | string; roomId: number | string | null; startsOn: string; endsOn: string; adjustmentType: 'fixed' | 'percent'; adjustmentValue: number; eventName: string }[] };
const TenantDashboard = () => {
    const { user } = useAuth();
    const [properties, setProperties] = useState<PropertyRow[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = async () => {
        setError('');
        try {
            const [propertiesResponse, categoriesResponse] = await Promise.all([
                api.get('/properties/mine'), api.get('/categories/mine')
            ]);
            setProperties(propertiesResponse.data);
            setCategories(categoriesResponse.data);
        } catch (caught) { setError(caught.response?.data?.message || 'Dashboard tenant gagal dimuat.'); }
        finally { setLoading(false); }
    };

    useEffect(() => { void load(); }, [user?._id]);
    if (loading) return <div className="property-loading">Memuat dashboard tenant…</div>;

    return <main className="rental-dashboard"><header className="dashboard-heading"><div><span className="rental-kicker">TENANT PROPERTYHUB</span><h1>Halo, {user?.name.split(' ')[0]}.</h1><p>Kelola properti, kategori, harga, dan ketersediaan.</p></div><Link className="dashboard-home-link" to="/">Lihat katalog <FaArrowRight /></Link></header>
        {error && <p className="rental-alert" role="alert">{error}</p>}
        <details className="tenant-menu"><summary><span><FaBuilding /> Properti dan kategori</span><FaChevronDown /></summary><div className="tenant-menu-content"><CategoryManager categories={categories} onChange={setCategories} /><PropertyManager properties={properties} categories={categories} onReload={load} /></div></details>
        <details className="tenant-menu"><summary><span><FaCalendarAlt /> Harga dan ketersediaan</span><FaChevronDown /></summary><div className="tenant-menu-content">{properties.length > 0 ? <SeasonalPriceManager properties={properties} onReload={load} /> : <p className="dashboard-empty">Belum ada properti untuk diatur.</p>}<AvailabilityReport properties={properties} /></div></details>
    </main>;
};

export default TenantDashboard;
