import vinext from "vinext";
import { defineConfig } from "vite";

// Node.js production target. No Cloudflare Worker or ChatGPT hosting plugins.
export default defineConfig({ plugins: [vinext()] });
