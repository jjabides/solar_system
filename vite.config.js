import { defineConfig } from "vite";
import glsl from 'vite-plugin-glsl'

export default defineConfig({
  plugins: [glsl()],
  resolve: {
    alias: {},
  },
  build: {
    sourcemap: true,
  },
  server: {
    port: 5200,
  },
  base: "/",
});
