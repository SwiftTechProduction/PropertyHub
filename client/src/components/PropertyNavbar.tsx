import { Link, NavLink, useNavigate } from 'react-router-dom';
import { FaArrowRight, FaBars, FaBuilding, FaHome, FaSearch, FaSignOutAlt, FaTimes } from 'react-icons/fa';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../context/AuthContext';

const PropertyNavbar = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);
    const [loginOpen, setLoginOpen] = useState(false);
    const closeMenu = () => setMenuOpen(false);
    const openLogin = (role: 'user' | 'tenant') => {
        setLoginOpen(false);
        navigate(`/login/${role}`);
    };

    const logoutAccount = () => {
        logout();
        closeMenu();
        navigate('/');
    };

    return (
        <header className="property-header">
            <div className="property-header-inner">
                <Link to="/" className="property-brand" onClick={closeMenu} aria-label="PropertyHub beranda"><span className="property-brand-icon"><FaHome /></span><span>property<span>hub</span></span></Link>
                <div className="property-header-actions"><button className="property-menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}>{menuOpen ? <FaTimes /> : <FaBars />}</button></div>
                <nav className={`property-nav${menuOpen ? ' property-nav-open' : ''}`} aria-label="Navigasi utama">
                    <NavLink to="/" end onClick={closeMenu}>Jelajahi</NavLink>
                    {user ? <><NavLink to="/dashboard" onClick={closeMenu}>{user.role === 'tenant' ? 'Kelola properti' : 'Pesanan saya'}</NavLink><Link to="/profile" className="property-signin" onClick={closeMenu}>Profil</Link><button className="property-account-button" onClick={logoutAccount}><FaSignOutAlt /> Keluar</button></> : <><Link to="/register" className="property-signin" onClick={closeMenu}>Daftar</Link><button type="button" className="property-login-button" onClick={() => { setLoginOpen(true); closeMenu(); }}>Masuk</button></>}
                </nav>
            </div>
            {loginOpen && createPortal(<div className="login-role-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setLoginOpen(false); }}>
                <section className="login-role-dialog" role="dialog" aria-modal="true" aria-labelledby="login-role-title">
                    <button className="login-role-close" type="button" aria-label="Tutup pilihan login" onClick={() => setLoginOpen(false)}><FaTimes /></button>
                    <h2 id="login-role-title">Masuk ke PropertyHub</h2>
                    <p>Saya ingin masuk sebagai</p>
                    <button className="login-role-option" type="button" onClick={() => openLogin('user')}><span><FaSearch /></span><strong>Pencari penginapan</strong><FaArrowRight /></button>
                    <button className="login-role-option" type="button" onClick={() => openLogin('tenant')}><span><FaBuilding /></span><strong>Pemilik penginapan</strong><FaArrowRight /></button>
                </section>
            </div>, document.body)}
        </header>
    );
};

export default PropertyNavbar;
