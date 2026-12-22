import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Prevents Render / CI production builds from shipping a missing, non-HTTPS,
 * or localhost API URL inside the compiled Admin Portal bundle.
 */
function requireProdApiUrlPlugin(): Plugin {
  return {
    name: 'require-prod-api-url',
    configResolved(config) {
      const enforce = process.env.RENDER === 'true' || process.env.REQUIRE_PROD_API_URL === 'true';
      if (config.command !== 'build' || !enforce) {
        return;
      }

      const rawUrl = (process.env.VITE_API_BASE_URL ?? '').trim();
      if (!rawUrl) {
        throw new Error(
          '[admin build] VITE_API_BASE_URL is required for production Render builds (e.g. https://api.example.com/api/v1).'
        );
      }

      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        throw new Error(`[admin build] VITE_API_BASE_URL is not a valid URL: "${rawUrl}"`);
      }

      if (parsed.protocol !== 'https:') {
        throw new Error(
          `[admin build] VITE_API_BASE_URL must use https:// in production (received "${parsed.protocol}").`
        );
      }

      const host = parsed.hostname.toLowerCase();
      if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
        throw new Error(
          `[admin build] VITE_API_BASE_URL must not point to localhost in production builds (received "${rawUrl}").`
        );
      }

      const normalizedPath = parsed.pathname.replace(/\/+$/, '');
      if (!normalizedPath.endsWith('/api/v1')) {
        throw new Error(
          `[admin build] VITE_API_BASE_URL must end with "/api/v1" in production builds (received "${rawUrl}").`
        );
      }
    }
  };
}

export default defineConfig({
  plugins: [react(), requireProdApiUrlPlugin()],
  build: {
    sourcemap: false
  },
  server: {
    port: 5173,
    strictPort: true
  },
  preview: {
    port: 4173,
    strictPort: true
  }
});
