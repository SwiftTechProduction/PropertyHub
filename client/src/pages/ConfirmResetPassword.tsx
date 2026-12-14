import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../utils/axios';

const ConfirmResetPassword = () => {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const token = params.get('token') || '';
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault(); setError('');
        if (password.length < 8 || password !== confirmation) return setError('Password minimal 8 karakter dan kedua isian harus sama.');
        setBusy(true);
        try { await api.post('/auth/reset-password', { token, password }); navigate('/login', { replace: true }); }
        catch (caught) { setError(caught.response?.data?.message || 'Tautan reset tidak valid.'); }
        finally { setBusy(false); }
    };

    return <section className="auth-panel"><div className="mb-8 text-center"><span className="eyebrow">PEMULIHAN AKUN</span><h1 className="mt-3 text-3xl font-extrabold text-slate-900">Buat password baru</h1><p className="mt-2 text-sm text-slate-500">Tautan hanya dapat digunakan sekali dan berlaku satu jam.</p></div>{error && <p className="notice notice-error" role="alert">{error}</p>}<form onSubmit={(event) => void submit(event)} className="space-y-5"><label className="field-label">Password baru<input type="password" required minLength={8} autoComplete="new-password" className="field-control mt-2" value={password} onChange={(event) => setPassword(event.target.value)} /></label><label className="field-label">Konfirmasi password<input type="password" required minLength={8} autoComplete="new-password" className="field-control mt-2" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label><button className="button-primary w-full" disabled={busy || !token}>{busy ? 'Menyimpan…' : 'Simpan password'}</button></form>{!token && <p className="notice notice-error">Token reset tidak ditemukan. <Link to="/forgot-password">Minta tautan baru</Link></p>}</section>;
};

export default ConfirmResetPassword;
