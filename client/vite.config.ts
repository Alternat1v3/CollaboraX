import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the API and the socket are proxied, so the client talks to
// its own origin and no URL needs configuring.
const target = process.env.API_PROXY_TARGET || 'http://localhost:8000';

export default defineConfig({
  plugins: [react({ babel: { plugins: [['babel-plugin-react-compiler']] } })],
  server: {
    port: 5173,
    proxy: {
      '/api': target,
      '/socket.io': { target, ws: true },
    },
  },
});
