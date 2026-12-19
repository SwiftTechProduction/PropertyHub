import { useEffect, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { FaGoogle } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const SocialLogin = ({ role, onError, returnTo = '/' }: { role: 'user' | 'tenant'; onError: (message: string) => void; returnTo?: string }) => {
    const [loading, setLoading] = useState(false);
    const { googleLogin } = useAuth();
    const navigate = useNavigate();
    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

    const signInWithGoogle = async (credential?: string) => {
        if (loading) return;
        if (!credential) return onError('Google tidak mengembalikan token login.');
        setLoading(true); onError('');
        try { await googleLogin(credential, role); navigate(role === 'tenant' ? '/dashboard' : returnTo); }
        catch (caught) { onError(caught instanceof Error ? caught.message : 'Login Google gagal.'); }
        finally { setLoading(false); }
    };

    return <div className="google-login"><span>ATAU</span>
        {googleClientId ? <GoogleLogin width="200" text="continue_with" onSuccess={(response) => void signInWithGoogle(response.credential)} onError={() => onError('Login Google dibatalkan atau gagal.')} /> : <button className="social-login-button" type="button" onClick={() => onError('Login Google belum dikonfigurasi.')}><FaGoogle /> Lanjutkan dengan Google</button>}
    </div>;
};

export default SocialLogin;