import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
export default defineConfig({
    plugins: [tailwindcss(), react()],
    build: {
        rollupOptions: {
            input: {
                store: resolve(process.cwd(), 'index.html'),
                admin: resolve(process.cwd(), 'admin.html'),
            },
        },
    },
});
