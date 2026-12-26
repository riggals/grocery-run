import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  base: process.env.VITE_BASE_URL ?? (command === "build" ? "/grocery-run/" : "/"),
  plugins: [react()],
  build: {
    outDir: "dist",
    sourcemap: false,
    target: "es2020",
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
  },
}));
