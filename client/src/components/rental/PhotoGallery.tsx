import { useEffect, useState } from 'react';
import { FaChevronLeft, FaChevronRight, FaPause, FaPlay } from 'react-icons/fa';

const PhotoGallery = ({ images, label, className = '' }: { images: string[]; label: string; className?: string }) => {
    const [selected, setSelected] = useState(0);
    const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    useEffect(() => {
        if (images.length < 2 || paused || hovered || focused) return;
        const timer = window.setInterval(() => { if (!document.hidden) setSelected((current) => (current + 1) % images.length); }, 5000);
        return () => window.clearInterval(timer);
    }, [images.length, paused, hovered, focused, selected]);
    if (!images.length) return null;
    const current = Math.min(selected, images.length - 1);
    return <div className={`photo-gallery ${className}`} role="region" aria-label={`Galeri ${label}`} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocus={() => setFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
        <div className="gallery-main"><img className="gallery-backdrop" src={images[current]} alt="" aria-hidden="true" /><img className="gallery-photo" src={images[current]} alt={`${label} ${current + 1}`} />
            {images.length > 1 && <><button type="button" className="gallery-arrow gallery-previous" title="Foto sebelumnya" aria-label={`Foto ${label} sebelumnya`} onClick={() => setSelected((current - 1 + images.length) % images.length)}><FaChevronLeft /></button><button type="button" className="gallery-arrow gallery-next" title="Foto berikutnya" aria-label={`Foto ${label} berikutnya`} onClick={() => setSelected((current + 1) % images.length)}><FaChevronRight /></button><span className="gallery-count">{current + 1} / {images.length}</span><button type="button" className="gallery-play" title={paused ? 'Putar otomatis' : 'Jeda putar otomatis'} aria-label={paused ? 'Putar foto otomatis' : 'Jeda putar otomatis'} onClick={() => setPaused(!paused)}>{paused ? <FaPlay /> : <FaPause />}</button></>}
        </div>
        {images.length > 1 && <div className="gallery-thumbnails" aria-label={`Foto ${label}`}>{images.map((image, index) => <button type="button" key={`${index}-${image.slice(-30)}`} aria-label={`Lihat ${label} ${index + 1}`} aria-pressed={current === index} onClick={() => setSelected(index)}><img src={image} alt="" /></button>)}</div>}
    </div>;
};

export default PhotoGallery;