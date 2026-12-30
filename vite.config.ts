import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * The live site ships as separate hashed files — JS, CSS, fonts and plate
 * photos all cacheable forever — with one chunk per page and per heavy
 * neighbour (the 3D city, Firebase), each fetched only when it is needed.
 * The kitchen desk keeps its single-file build in vite.admin.config.ts.
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  preview: { host: "0.0.0.0", allowedHosts: true },
  build: {
    target: "es2022",
    // Small icons may inline; dish photos and fonts travel as real files.
    assetsInlineLimit: 4096,
    modulePreload: { polyfill: false },
    rollupOptions: {
      output: {
        // React's own chunk keeps a stable hash across deploys, so returning
        // visitors skip re-downloading it when only our code changed.
        manualChunks: (id) => (/node_modules\/(react|react-dom|react-router|scheduler)\//.test(id) ? "vendor-react" : undefined),
      },
    },
  },
});
