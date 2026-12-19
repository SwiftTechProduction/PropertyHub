import { useState } from 'react';
import axios from 'axios';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SocialLogin from '../components/SocialLogin';

type ErrorBody = { message?: string };

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const returnTo = typeof location.state?.from === 'string' && location.state.from.startsWith('/properties/') ? location.state.from : '/';
    const { role } = useParams();
    const expectedRole = role === 'tenant' || role === 'user' ? role : undefined;

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault(); setLoading(true); setError('');
        try {
            const user = await login(email, password, expectedRole);
            navigate(user.role === 'tenant' ? '/dashboard' : returnTo);
        }
        catch (caught) { setError(errorMessage(caught)); }
        finally { setLoading(false); }
    };

    return <section className="auth-panel"><div className="mb-8 text-center"><span className="eyebrow">{expectedRole === 'tenant' ? 'TENANT PROPERTYHUB' : expectedRole === 'user' ? 'PENYEWA PROPERTYHUB' : 'PROPERTYHUB ACCOUNT'}</span><h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900">Selamat datang kembali</h1><p className="mt-2 text-sm text-slate-500">Masuk untuk mengelola akun atau properti.</p></div>
        {error && <p role="alert" className="notice notice-error">{error}</p>}
        <form onSubmit={(event) => void submit(event)} className="space-y-5"><label className="field-label" htmlFor="login-email">Alamat email<input id="login-email" type="email" required autoComplete="email" className="field-control mt-2" value={email} onChange={(event) => setEmail(event.target.value)} /></label><label className="field-label" htmlFor="login-password">Password<input id="login-password" type="password" required autoComplete="current-password" className="field-control mt-2" value={password} onChange={(event) => setPassword(event.target.value)} /></label><button type="submit" disabled={loading} className="button-primary w-full">{loading ? 'Memproses…' : 'Masuk ke akun'}</button></form>
        <Link className="mt-4 block text-center text-sm font-semibold text-violet-700" to="/forgot-password">Lupa password?</Link>
        <SocialLogin role={expectedRole || 'user'} returnTo={returnTo} onError={setError} />
        <p className="mt-7 text-center text-sm text-slate-500">Belum punya akun? <Link to={`/register/${expectedRole || 'user'}`} className="font-bold text-violet-700 hover:underline">Daftar sekarang</Link></p>
    </section>;
};

const errorMessage = (caught: unknown) => {
    if (axios.isAxiosError<ErrorBody>(caught)) return caught.response?.data?.message || 'Permintaan gagal. Coba lagi.';
    return caught instanceof Error ? caught.message : 'Permintaan gagal. Coba lagi.';
};

export default Login;
