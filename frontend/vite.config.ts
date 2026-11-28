import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Demo mode reads the demo study sets and the pure algorithm files from ../backend.
    fs: { allow: [".."] },
    proxy: { "/api": "http://localhost:4000" },
  },
});
