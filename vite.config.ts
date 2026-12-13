import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  // Replace Lovable's default Cloudflare Nitro target with Netlify's adapter.
  nitro: false,
  tanstackStart: {
    server: { entry: "server" },
  },
  vite: {
    plugins: process.env['NETLIFY'] ? [(await import('@netlify/vite-plugin-tanstack-start')).default()] : [],
  },
});
