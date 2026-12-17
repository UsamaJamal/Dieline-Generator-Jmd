import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app-carry-handle-v4.tsx', 'resources/js/pages/editor.tsx', 'resources/js/pages/boxes.tsx'],
            ssr: 'resources/js/ssr.jsx',
            refresh: true,
        }),
        react(),
        tailwindcss(),
    ],
    server: {

        host: '0.0.0.0',
        port: 5173,
        strictPort: true,
        // In Docker the dev server binds 0.0.0.0; tell the browser to reach it on localhost.
        hmr: { host: 'localhost' },
        watch: {
            ignored: ['**/vendor/**', '**/storage/**', '**/public/build/**', '**/bootstrap/cache/**', '**/.git/**'],
            ...(process.env.CHOKIDAR_USEPOLLING === 'true'
                ? { usePolling: true, interval: Number(process.env.CHOKIDAR_INTERVAL || 1500) }
                : {}),
        },
    },
    esbuild: {
        jsx: 'automatic',
    },
    build: {
        // Keep the last complete build available while Docker's watcher rebuilds.
        emptyOutDir: process.env.DOCKER_BUILD_WATCH !== 'true',
        ...(process.env.DOCKER_BUILD_WATCH === 'true' ? { watch: { chokidar: { usePolling: true, interval: 1500 } } } : {}),
        rollupOptions: {
            output: {
                // Code shared by the editor page and the lazy 3D chunk gets its own chunk.
                // Without this Rollup folds the editor page into a shared chunk and the
                // Vite manifest loses "resources/js/pages/editor.tsx" (500 on /editor).
                manualChunks(id) {
                    const path = id.replace(/\\/g, '/');
                    // lib/three (except materials) stays out, so Three.js only loads with the 3D chunk.
                    const shared = /\/resources\/js\/(lib\/dieline\/|lib\/three\/materials|store\/|types\/)/;
                    if (shared.test(path) || /node_modules\/(clipper2-js|zundo)\//.test(path)) {
                        return 'editor-core';
                    }
                },
            },
        },
    },
});
