import path from "path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  css: {
    postcss: "./postcss.config.mjs",
  },
  server: {
    port: 3000,
    host: true,
    proxy: {
      "/api": {
        target: "https://api.monitoring.mashmari.in",
        changeOrigin: true,
      },
      "/auth": {
        target: "https://api.monitoring.mashmari.in",
        changeOrigin: true,
      },
      "/mam": {
        target: "https://api.monitoring.mashmari.in",
        changeOrigin: true,
      },
    },
  },
})
