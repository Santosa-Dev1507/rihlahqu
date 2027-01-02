import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globIgnores: ['**/*.wasm'],
      },
      includeAssets: ['splash_compressed.jpg', 'bg_game.jpg'],
      manifest: {
        name: "RihlahQu — Platform Pembelajaran Al-Qur'an",
        short_name: "RihlahQu",
        description: "Platform pembelajaran Al-Qur'an PAI SMP: Membaca, Tajwid, Terjemahan, Susun Ayat, & Setor Hafalan.",
        theme_color: '#0B1528',
        background_color: '#0B1528',
        display: 'standalone',
        icons: [
          {
            src: '/splash_compressed.jpg',
            sizes: '512x512',
            type: 'image/jpeg'
          }
        ]
      }
    })
  ]
});
