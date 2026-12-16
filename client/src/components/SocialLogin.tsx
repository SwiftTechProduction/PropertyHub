import { useEffect, useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { FaFacebookF, FaGoogle } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

type FacebookResponse = { authResponse?: { accessToken?: string } };
declare global {
    interface Window {
        FB?: {
            init: (options: { appId: string; version: string }) => void;
            login: (callback: (response: FacebookResponse) => void, options: { scope: string }) => void;
        };
    }
}

const SocialLogin = ({ role, onError }: { role: 'user' | 'tenant'; onError: (message: string) => void }) => {
    const [loading, setLoading] = useState(false);
    const [facebookReady, setFacebookReady] = useState(false);
    const { googleLogin, facebookLogin } = useAuth();
    const navigate = useNavigate();
    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
    const facebookAppId = import.meta.env.VITE_FACEBOOK_APP_ID?.trim();

    useEffect(() => {
        if (!facebookAppId) return;
        const initialize = () => {
            if (!window.FB) return;
            window.FB.init({ appId: facebookAppId, version: 'v24.0' });
            setFacebookReady(true);
        };
        if (window.FB) { initialize(); return; }
        let script = document.getElementById('facebook-jssdk') as HTMLScriptElement | null;
        if (!script) {
            script = document.createElement('script');
            script.id = 'facebook-jssdk';
            script.src = 'https://connect.facebook.net/en_US/sdk.js';
            script.async = true;
            document.head.appendChild(script);
        }
        script.addEventListener('load', initialize);
        return () => script?.removeEventListener('load', initialize);
    }, [facebookAppId]);

    const signInWithGoogle = async (credential?: string) => {
        if (loading) return;
        if (!credential) return onError('Google tidak mengembalikan token login.');
        setLoading(true); onError('');
        try { await googleLogin(credential, role); navigate(role === 'tenant' ? '/dashboard' : '/'); }
        catch (caught) { onError(caught instanceof Error ? caught.message : 'Login Google gagal.'); }
        finally { setLoading(false); }
    };

    const signInWithFacebook = () => {
        if (!facebookAppId) return onError('Login Facebook belum dikonfigurasi.');
        if (window.location.protocol !== 'https:') return onError('Login Facebook memerlukan HTTPS. Gunakan alamat HTTPS aplikasi yang sudah didaftarkan di Meta.');
        if (!facebookReady || !window.FB) return onError('Facebook belum siap. Periksa koneksi lalu coba lagi.');
        if (loading) return;
        onError('');
        try {
            window.FB.login(async (response) => {
                if (!response.authResponse?.accessToken) return onError('Login Facebook dibatalkan atau gagal.');
                setLoading(true);
                try { await facebookLogin(response.authResponse.accessToken, role); navigate(role === 'tenant' ? '/dashboard' : '/'); }
                catch (caught) { onError(caught instanceof Error ? caught.message : 'Login Facebook gagal.'); }
                finally { setLoading(false); }
            }, { scope: 'public_profile,email' });
        } catch {
            onError('Login Facebook gagal dibuka. Periksa HTTPS dan pengaturan aplikasi Meta.');
        }
    };

    return <div className="google-login"><span>ATAU</span>
        {googleClientId ? <GoogleLogin width="200" text="continue_with" onSuccess={(response) => void signInWithGoogle(response.credential)} onError={() => onError('Login Google dibatalkan atau gagal.')} /> : <button className="social-login-button" type="button" onClick={() => onError('Login Google belum dikonfigurasi.')}><FaGoogle /> Lanjutkan dengan Google</button>}
        <button className="social-login-button" type="button" disabled={loading} onClick={signInWithFacebook}><FaFacebookF className="facebook-icon" /> Lanjutkan dengan Facebook</button>
    </div>;
};

export default SocialLogin;