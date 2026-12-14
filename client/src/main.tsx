import React from 'react'
import ReactDOM from 'react-dom/client'
import { GoogleOAuthProvider } from '@react-oauth/google'
import App from './App'
import './index.css'
import './property-shell.css'
import './property-catalog.css'
import './property-detail.css'
import './property-dashboard.css'
import './property-responsive.css'
import './property-auth.css'
import { AuthProvider } from './context/AuthContext'

/** Memasang provider autentikasi dan merender aplikasi React pada elemen root. */
const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
const application = (
    <React.StrictMode>
        <AuthProvider>
            <App />
        </AuthProvider>
    </React.StrictMode>
);

ReactDOM.createRoot(document.getElementById('root')).render(
    googleClientId ? <GoogleOAuthProvider clientId={googleClientId}>{application}</GoogleOAuthProvider> : application,
)
