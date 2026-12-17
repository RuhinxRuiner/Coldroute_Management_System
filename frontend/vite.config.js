import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In dev, any request to /api is forwarded to the Python server.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
});
