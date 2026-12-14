import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/axios';

const ForgotPassword = () => {
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault(); setBusy(true); setError(''); setMessage('');
        try { const { data } = await api.post('/auth/forgot-password', { email }); setMessage(data.message); }
        catch (caught) { setError(caught.response?.data?.message || 'Email reset gagal dikirim.'); }
        finally { setBusy(false); }
    };

    return <section className="auth-panel"><div className="mb-8 text-center"><span className="eyebrow">PEMULIHAN AKUN</span><h1 className="mt-3 text-3xl font-extrabold text-slate-900">Reset password</h1><p className="mt-2 text-sm text-slate-500">Tautan sekali pakai akan dikirim ke email terdaftar. Akun Google atau Facebook tanpa password harus masuk melalui layanan tersebut.</p></div>{error && <p className="notice notice-error" role="alert">{error}</p>}{message && <p className="notice notice-success" role="status">{message}</p>}<form onSubmit={(event) => void submit(event)} className="space-y-5"><label className="field-label">Alamat email<input type="email" required autoComplete="email" className="field-control mt-2" value={email} onChange={(event) => setEmail(event.target.value)} /></label><button className="button-primary w-full" disabled={busy}>{busy ? 'Mengirim…' : 'Kirim tautan reset'}</button></form><p className="mt-6 text-center text-sm"><Link to="/login">Kembali ke login</Link></p></section>;
};

export default ForgotPassword;
