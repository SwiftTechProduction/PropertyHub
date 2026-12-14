import { useEffect, useState } from 'react';
import { FaBell } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import api from '../utils/axios';

type Notification = { _id: string | number; message: string; readAt: string | null; createdAt: string };
const NotificationBell = ({ userId }: { userId: string | number }) => {
    const [items, setItems] = useState<Notification[]>([]);
    const [open, setOpen] = useState(false);
    const [error, setError] = useState(false);
    useEffect(() => {
        let active = true;
        const load = () => { void api.get('/notifications').then(({ data }) => { if (active) { setItems(data); setError(false); } }).catch(() => { if (active) setError(true); }); };
        load();
        const timer = window.setInterval(load, 30000);
        window.addEventListener('notifications:refresh', load);
        return () => { active = false; window.clearInterval(timer); window.removeEventListener('notifications:refresh', load); };
    }, [userId]);
    const unread = items.filter((item) => !item.readAt).length;
    const markRead = async (item: Notification) => {
        setOpen(false);
        if (item.readAt) return;
        try { await api.patch(`/notifications/${item._id}/read`); setItems((current) => current.map((entry) => entry._id === item._id ? { ...entry, readAt: new Date().toISOString() } : entry)); }
        catch { setError(true); }
    };
    return <div className="notification-bell"><button type="button" className="notification-toggle" title="Notifikasi" aria-label={`Notifikasi${unread ? `, ${unread} belum dibaca` : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}><FaBell />{unread > 0 && <span>{unread > 99 ? '99+' : unread}</span>}</button>
        {open && <section className="notification-menu" aria-label="Daftar notifikasi"><div className="notification-heading"><strong>Notifikasi</strong><button type="button" onClick={() => setOpen(false)} aria-label="Tutup notifikasi">×</button></div>{error && <p>Notifikasi belum dapat dimuat.</p>}{!error && !items.length && <p>Belum ada notifikasi.</p>}<div className="notification-list">{items.map((item) => <Link className={item.readAt ? '' : 'notification-unread'} key={item._id} to="/dashboard" onClick={() => void markRead(item)}><span>{item.message}</span><small>{new Date(item.createdAt).toLocaleString('id-ID')}</small></Link>)}</div></section>}
    </div>;
};
export default NotificationBell;