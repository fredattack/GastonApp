import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
import { execSync } from 'child_process';

function buildVersion(): string {
    if (process.env.GASTON_VERSION) return process.env.GASTON_VERSION;
    if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
    try {
        return execSync('git rev-parse --short HEAD').toString().trim();
    } catch {
        return 'inconnue';
    }
}

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [
        react(),
        {
            name: 'gaston-version',
            transformIndexHtml: () => [
                { tag: 'meta', attrs: { name: 'gaston-version', content: buildVersion() }, injectTo: 'head' },
            ],
        },
        // Application installable sur l'écran d'accueil et lisible sans réseau.
        VitePWA({
            registerType: 'autoUpdate',
            injectRegister: false,
            includeAssets: ['favicon.png', 'logo192.png', 'logo512.png'],
            manifest: {
                name: 'Gaston, vos chiens et chats',
                short_name: 'Gaston',
                description: 'Repas, soins, rendez-vous, réserves : toute la maison suit vos chiens et chats.',
                lang: 'fr',
                start_url: '/aujourdhui',
                scope: '/',
                display: 'standalone',
                orientation: 'any',
                theme_color: '#3D5A4A',
                background_color: '#F4F1E8',
                icons: [
                    { src: 'logo192.png', sizes: '192x192', type: 'image/png' },
                    { src: 'logo512.png', sizes: '512x512', type: 'image/png' },
                    {
                        src: 'logo512.png',
                        sizes: '512x512',
                        type: 'image/png',
                        purpose: 'maskable',
                    },
                ],
            },
            workbox: {
                navigateFallback: '/index.html',
                navigateFallbackDenylist: [/^\/api\//],
                globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2}', 'locales/fr/*.json'],
                maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
                cleanupOutdatedCaches: true,
                skipWaiting: true,
                clientsClaim: true,
                runtimeCaching: [
                    {
                        urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
                        handler: 'StaleWhileRevalidate',
                        options: { cacheName: 'polices' },
                    },
                ],
            },
        }),
    ],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
            '@c': path.resolve(__dirname, './src/components'),
        },
    },
    server: {
        port: 4480,
        proxy: {
            '/api': {
                target: process.env.VITE_PROXY_TARGET || 'http://localhost:3008',
                changeOrigin: true,
                secure: false,
            },
        },
    },
    preview: {
        port: 4481,
        strictPort: true,
    },
});
