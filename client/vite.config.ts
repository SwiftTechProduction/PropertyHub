import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

/** Mengatur plugin React dan proxy API lokal saat menjalankan Vite. */
export default defineConfig(({ mode }) => ({
    plugins: [react(), ...(mode === 'https' ? [basicSsl()] : [])],
    server: {
        host: 'localhost',
        port: 5173,
        strictPort: true,
        proxy: {
            '/api': 'http://localhost:5000',
        },
    },
}))
