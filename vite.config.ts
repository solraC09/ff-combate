import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite: servidor de desenvolvimento rápido + empacotador para produção.
export default defineConfig({
  plugins: [react()],
});
