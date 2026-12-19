import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Same-origin in development, so the session cookie flows without CORS.
  server: { port: 5180, strictPort: true, proxy: { '/api': 'http://localhost:4000' } },
});
