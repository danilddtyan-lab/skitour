import { defineConfig } from 'vite';
export default defineConfig({ base: "/skitour/", build: { target: 'es2020', chunkSizeWarningLimit: 900 } });
