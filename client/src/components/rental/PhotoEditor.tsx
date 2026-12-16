import { useState } from 'react';
import { FaCloudUploadAlt, FaPlus, FaTrash } from 'react-icons/fa';
import { readPropertyPhoto } from '../../utils/fileValidation';

const PhotoEditor = ({ images, onChange, onError, label }: { images: string[]; onChange: (images: string[]) => void; onError: (message: string) => void; label: string }) => {
    const [url, setUrl] = useState('');
    const addPhotos = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.target.files || []);
        event.target.value = '';
        if (!files.length) return;
        try {
            if (images.length + files.length > 5) throw new Error('Maksimal 5 foto.');
            const added = await Promise.all(files.map(readPropertyPhoto));
            const next = [...images, ...added];
            if (next.reduce((total, image) => total + image.length, 0) > 4_000_000) throw new Error('Total foto maksimal 3 MB.');
            onChange(next);
            onError('');
        } catch (caught) { onError(caught instanceof Error ? caught.message : 'Foto gagal dibaca.'); }
    };

    return <div className="photo-editor">
        <div className="photo-upload"><span className="photo-upload-title">{label}</span><span className="photo-upload-hint">JPG atau PNG · Maksimal 5 foto · Total 3 MB</span><label className="photo-upload-button"><FaCloudUploadAlt /> Pilih foto<input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" multiple onChange={(event) => void addPhotos(event)} /></label></div>
        <div className="photo-url"><label>URL foto (opsional)<input type="url" maxLength={1000} value={url} onChange={(event) => setUrl(event.target.value)} /></label><button type="button" title="Tambah URL foto" aria-label="Tambah URL foto" onClick={() => { try { const parsed = new URL(url); if (!['http:', 'https:'].includes(parsed.protocol) || url.length > 1000 || images.length >= 5 || images.reduce((total, image) => total + image.length, url.length) > 4_000_000) throw new Error(); onChange([...images, url]); setUrl(''); onError(''); } catch { onError('URL foto harus HTTP(S) dan galeri maksimal 5 foto dengan total 3 MB.'); } }}><FaPlus /></button></div>
        {images.length > 0 && <div className="photo-previews">{images.map((image, index) => <div key={`${index}-${image.slice(-30)}`}><img src={image} alt={`${label} ${index + 1}`} /><button type="button" title="Hapus foto" aria-label={`Hapus ${label} ${index + 1}`} onClick={() => onChange(images.filter((_, photoIndex) => photoIndex !== index))}><FaTrash /></button></div>)}</div>}
    </div>;
};

export default PhotoEditor;