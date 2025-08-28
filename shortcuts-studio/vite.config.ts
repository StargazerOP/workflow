import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./"),
      "./components": path.resolve(__dirname, "./components"),
      "./types": path.resolve(__dirname, "./types"),
      "./styles": path.resolve(__dirname, "./styles")
    },
  },
})