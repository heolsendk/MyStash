import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// In development the API runs separately (bun run dev in ../server); Vite forwards /api to it.
// In production the server serves the built files and the API from the same address.
export default defineConfig({
  server: {
    port: 8000,
    proxy: {
      "/api": "http://localhost:3000",
      "/health": "http://localhost:3000",
    },
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 800,
  },
});
