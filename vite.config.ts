import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/',
  plugins: [react()],
  assetsInclude: ['**/*.glb', '**/*.gltf', '**/*.otf'],
  server: {
    port: 5173,
    open: false,
  },
});
