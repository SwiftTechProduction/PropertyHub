import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SocialLogin from '../components/SocialLogin';

const Register = () => {
    const { role: roleParam } = useParams();
    const fixedRole = roleParam === 'tenant' || roleParam === 'user' ? roleParam : undefined;
    const [role, setRole] = useState<'user' | 'tenant'>(fixedRole || 'user');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [businessName, setBusinessName] = useState('');
    const [otp, setOtp] = useState('');
    const [password, setPassword] = useState('');
    const [showOTP, setShowOTP] = useState(false);
    const [needsVerification, setNeedsVerification] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [loading, setLoading] = useState(false);
    const { user, register, resendVerificationOTP, verifyOTP } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        if (fixedRole) {
            setRole(fixedRole);
        }
    }, [fixedRole]);

    if (user) return <Navigate to="/profile" replace />;

    const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setLoading(true);
        setError('');
        setNotice('');

        try {
            if (showOTP) {
                await verifyOTP(email, otp, password);
                navigate(`/login/${role}`);
                return;
            }

            const result = await register(name, email, role, phone, businessName);
            setShowOTP(true);
            setNeedsVerification(false);
            setNotice(result.message);
        } catch (caught) {
            if (caught && typeof caught === 'object' && 'needsVerification' in caught && caught.needsVerification) {
                setNeedsVerification(true);
                setError('Email ini sudah terdaftar, tetapi akun belum diverifikasi. Kirim ulang OTP untuk melanjutkan.');
            } else {
                setError(caught instanceof Error ? caught.message : 'Pendaftaran gagal. Coba lagi.');
            }
        } finally { setLoading(false); }
    };

    const resendOTP = async () => {
        setLoading(true);
        setError('');
        setNotice('');

        try {
            const result = await resendVerificationOTP(email);
            setShowOTP(true);
            setNeedsVerification(false);
            setNotice(result.message);
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : 'Kode verifikasi belum dapat dikirim ulang.');
        } finally { setLoading(false); }
    };

    return <section className="auth-panel">
        <div className="text-center mb-8"><span className="eyebrow">{role === 'tenant' ? 'DAFTAR TENANT' : 'DAFTAR PENYEWA'} · PROPERTYHUB</span><h1 className="mt-3 text-3xl font-extrabold text-gray-900 mb-2">Buat akun</h1><p className="text-gray-500">Buat akun untuk menjelajahi atau mengelola properti.</p></div>
        {error && <div role="alert" className="notice notice-error">{error}</div>}
        {notice && <div role="status" className="notice notice-success">{notice}</div>}
        <form onSubmit={(event) => void submit(event)} className="space-y-5">
            {!showOTP ? <>
                <label className="field-label" htmlFor="register-name">Nama lengkap<input id="register-name" className="field-control mt-2" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label>
                <label className="field-label" htmlFor="register-email">Alamat email<input id="register-email" type="email" className="field-control mt-2" required value={email} onChange={(event) => { setEmail(event.target.value); setNeedsVerification(false); }} /></label>
                {!fixedRole && <label className="field-label" htmlFor="register-role">Saya mendaftar sebagai<select id="register-role" className="field-control mt-2" value={role} onChange={(event) => setRole(event.target.value as 'user' | 'tenant')}><option value="user">Penyewa — menjelajahi katalog properti</option><option value="tenant">Tenant — memasang dan mengelola properti</option></select></label>}
                {role === 'tenant' && <><label className="field-label" htmlFor="tenant-phone">Nomor telepon tenant<input id="tenant-phone" type="tel" className="field-control mt-2" required maxLength={30} value={phone} onChange={(event) => setPhone(event.target.value)} /></label><label className="field-label" htmlFor="tenant-business">Nama usaha / penginapan<input id="tenant-business" className="field-control mt-2" required maxLength={120} value={businessName} onChange={(event) => setBusinessName(event.target.value)} /></label></>}
            </> : <>
                <p className="notice notice-success">Kode verifikasi dikirim ke email. Periksa inbox atau folder spam.</p>
                <label className="field-label" htmlFor="register-otp">Kode verifikasi (OTP)<input id="register-otp" inputMode="numeric" className="field-control mt-2" required maxLength={6} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))} /></label>
                <label className="field-label" htmlFor="set-password">Buat password (minimal 8 karakter)<input id="set-password" type="password" autoComplete="new-password" className="field-control mt-2" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
            </>}
            {!needsVerification && <button type="submit" disabled={loading} className="button-primary w-full">{loading ? 'Memproses...' : showOTP ? 'Verifikasi dan buat password' : 'Daftar'}</button>}
        </form>
        {(needsVerification || showOTP) && <button type="button" disabled={loading} onClick={() => void resendOTP()} className="mt-4 w-full text-sm font-semibold">{loading ? 'Mengirim kode...' : 'Kirim ulang kode verifikasi'}</button>}
        {!needsVerification && !showOTP && <button type="button" disabled={loading} onClick={() => void resendOTP()} className="mt-4 w-full text-sm font-semibold">Sudah daftar? Kirim ulang kode verifikasi</button>}
        {!showOTP && <SocialLogin role={role} onError={setError} />}
        {!showOTP && <p className="text-center mt-6 text-gray-600">Sudah punya akun? <Link to={`/login/${role}`} className="font-bold text-violet-700 hover:underline">Masuk</Link></p>}
    </section>;
};

export default Register;