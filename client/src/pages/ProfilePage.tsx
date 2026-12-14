import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { FaCamera, FaCheck, FaCheckCircle, FaFacebookF, FaGoogle } from 'react-icons/fa';
import api from '../utils/axios';
import { useAuth } from '../context/AuthContext';
import { readProfilePhoto } from '../utils/fileValidation';

type ConnectedAccounts = {
    googleConnected: boolean;
    googleEmail: string | null;
    facebookConnected: boolean;
    facebookEmail: string | null;
};

const ProfilePage = () => {
    const { user, updateUser, logout } = useAuth();
    const navigate = useNavigate();
    const [name, setName] = useState(user?.name || '');
    const [profileImage, setProfileImage] = useState(user?.profileImage || '');
    const [phone, setPhone] = useState(user?.phone || '');
    const [businessName, setBusinessName] = useState(user?.businessName || '');
    const [newEmail, setNewEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [emailStage, setEmailStage] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [hasPassword, setHasPassword] = useState<boolean | null>(null);
    const [connectedAccounts, setConnectedAccounts] = useState<ConnectedAccounts | null>(null);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!user?._id) return;
        let active = true;
        api.get('/auth/profile').then(({ data }) => {
            if (typeof data.hasPassword !== 'boolean') throw new Error('Status password tidak tersedia.');
            if (active) {
                setHasPassword(data.hasPassword);
                setConnectedAccounts({
                    googleConnected: data.googleConnected === true,
                    googleEmail: data.googleEmail || null,
                    facebookConnected: data.facebookConnected === true,
                    facebookEmail: data.facebookEmail || null,
                });
            }
        }).catch(() => {
            if (active) setError('Status password belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.');
        });
        return () => { active = false; };
    }, [user?._id]);

    if (!user) return <Navigate to="/" replace />;

    const selectPhoto = async (file?: File) => {
        if (!file) return;
        try { setProfileImage(await readProfilePhoto(file)); setError(''); }
        catch (caught) { setError(caught.message || 'Foto profil tidak valid.'); }
    };

    const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setBusy(true); setError(''); setMessage('');
        try {
            await api.put('/auth/profile', { name, profileImage: profileImage === (user.profileImage || '') ? undefined : profileImage, phone, businessName, currentPassword, newPassword });
            updateUser({ name, profileImage, phone, businessName });
            setCurrentPassword(''); setNewPassword('');
            setMessage('Profil berhasil disimpan.');
        } catch (caught) { setError(caught.response?.data?.message || 'Profil belum dapat diperbarui.'); }
        finally { setBusy(false); }
    };

    const sendEmailOtp = async () => {
        setBusy(true); setError(''); setMessage('');
        try {
            const { data } = await api.post('/auth/change-email', { email: newEmail });
            setEmailStage(true); setMessage(data.message); setOtp('');
        } catch (caught) { setError(caught.response?.data?.message || 'Email baru belum dapat diverifikasi.'); }
        finally { setBusy(false); }
    };

    const verifyEmail = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault(); setBusy(true); setError('');
        try {
            const { data } = await api.post('/auth/verify-email-change', { otp });
            setMessage(data.message); logout(); navigate(`/login/${user.role}`);
        } catch (caught) { setError(caught.response?.data?.message || 'Kode verifikasi tidak valid.'); }
        finally { setBusy(false); }
    };

    return <main className="profile-page"><header><span className="rental-kicker">AKUN PROPERTYHUB</span><h1>Profil dan keamanan</h1><p>Kelola informasi pribadi dan akses akunmu.</p></header>
        {error && <p className="rental-alert" role="alert">{error}</p>}{message && <p className="rental-success" role="status">{message}</p>}
        <section className="profile-section"><div><h2>Informasi profil</h2><p>{user.role === 'tenant' ? 'Informasi akun pengelola penginapan.' : 'Informasi akun penyewa.'}</p></div><form className="dashboard-form" onSubmit={(event) => void saveProfile(event)}><label className="profile-photo-label"><span className="profile-photo-preview">{profileImage ? <img src={profileImage} alt="Foto profil" /> : <FaCamera />}</span><span>Foto profil <small>JPG, PNG, GIF · maksimal 1 MB</small></span><input type="file" accept=".jpg,.jpeg,.png,.gif,image/jpeg,image/png,image/gif" onChange={(event) => void selectPhoto(event.target.files?.[0])} /></label><label>Nama lengkap<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label>{user.role === 'tenant' && <><label>Nomor telepon<input type="tel" maxLength={30} value={phone} onChange={(event) => setPhone(event.target.value)} /></label><label>Nama usaha<input maxLength={120} value={businessName} onChange={(event) => setBusinessName(event.target.value)} /></label></>}<label>Email saat ini<input disabled value={user.email} /></label>{hasPassword === true && <><label>Password saat ini<input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label><label>Password baru<input type="password" minLength={8} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label></>}{hasPassword === false && <p className="notice notice-info">Akun ini masuk menggunakan Google atau Facebook dan tidak memiliki password PropertyHub. Untuk mengubah password, gunakan pengaturan akun Google atau Facebook.</p>}<button className="dark-action" disabled={busy}><FaCheck /> Simpan perubahan</button></form></section>
        {connectedAccounts && <section className="profile-section"><div><h2>Akun terhubung</h2><p>Alamat ini terpisah dari email kontak PropertyHub.</p></div><div className="connected-accounts">
            {hasPassword === false && !connectedAccounts.googleConnected && !connectedAccounts.facebookConnected && <p className="connected-accounts-note">Informasi akun sosial lama belum tersedia. Masuk kembali melalui penyedia untuk memperbaruinya.</p>}
            {([['Google', FaGoogle, connectedAccounts.googleConnected, connectedAccounts.googleEmail], ['Facebook', FaFacebookF, connectedAccounts.facebookConnected, connectedAccounts.facebookEmail]] as const).map(([provider, Icon, connected, email]) => <div className="connected-account" key={provider}>
                <span className={`connected-account-icon ${provider === 'Facebook' ? 'facebook' : 'google'}`}><Icon aria-hidden="true" /></span>
                <div className="connected-account-info"><strong>{provider}</strong><span>{connected ? email || 'Email belum tersedia. Masuk kembali jika email dibagikan.' : 'Belum terhubung'}</span></div>
                {connected && <span className="connected-account-status"><FaCheckCircle aria-hidden="true" /> Terhubung</span>}
            </div>)}
            <p className="connected-accounts-note">Status dan email berdasarkan login terakhir. Email dapat berbeda dari email kontak.</p>
        </div></section>}
        <section className="profile-section"><div><h2>Ganti alamat email</h2><p>Email baru harus diverifikasi sebelum menggantikan alamat saat ini.</p></div>{emailStage ? <form className="dashboard-form" onSubmit={(event) => void verifyEmail(event)}><label>Kode verifikasi<input required inputMode="numeric" maxLength={6} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))} /></label><button className="dark-action" disabled={busy}>Verifikasi email</button><button type="button" className="button-secondary" disabled={busy} onClick={() => void sendEmailOtp()}>Kirim ulang kode</button><button type="button" className="button-secondary" disabled={busy} onClick={() => setEmailStage(false)}>Ubah email baru</button></form> : <form className="dashboard-form" onSubmit={(event) => { event.preventDefault(); void sendEmailOtp(); }}><label>Email baru<input type="email" required value={newEmail} onChange={(event) => setNewEmail(event.target.value)} /></label><button className="dark-action" disabled={busy}>Kirim kode verifikasi</button></form>}</section>
    </main>;
};

export default ProfilePage;
