import { Link, NavLink } from 'react-router-dom';
import { FaBars, FaHome, FaTimes } from 'react-icons/fa';
import { useState } from 'react';

const PropertyNavbar = () => {
    const [menuOpen, setMenuOpen] = useState(false);
    const closeMenu = () => setMenuOpen(false);

    return (
        <header className="property-header">
            <div className="property-header-inner">
                <Link to="/" className="property-brand" onClick={closeMenu} aria-label="PropertyHub beranda"><span className="property-brand-icon"><FaHome /></span><span>property<span>hub</span></span></Link>
                <div className="property-header-actions"><button className="property-menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}>{menuOpen ? <FaTimes /> : <FaBars />}</button></div>
                <nav className={`property-nav${menuOpen ? ' property-nav-open' : ''}`} aria-label="Navigasi utama">
                    <NavLink to="/" end onClick={closeMenu}>Jelajahi</NavLink>
                    <a href="#stays" onClick={closeMenu}>Penginapan</a>
                    <a href="#tentang" onClick={closeMenu}>Tentang</a>
                </nav>
            </div>
        </header>
    );
};

export default PropertyNavbar;
