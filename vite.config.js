import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// La app llama a /api/... y Vite reenvía esas peticiones al backend Spring Boot (puerto 8080).
// Así en desarrollo no hay problemas de CORS. En producción se usa VITE_API_URL (ver .env.example).
const proxy = {
  '/api': {
    target: 'http://localhost:8080',
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
});
