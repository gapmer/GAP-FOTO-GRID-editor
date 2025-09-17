// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // ใส่ชื่อรีโปของคุณตรงนี้ให้ตรงกันเป๊ะ
  base: process.env.NODE_ENV === "production"
    ? "/GAP-FOTO-GRID-editor/"
    : "/",
});