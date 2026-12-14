import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const ROOT = new URL('.', import.meta.url).pathname;

/** site.webmanifest (the installed-app name and icons), built from the same VITE_APP_NAME as the page. */
function manifest(name: string): Plugin {
  const body = JSON.stringify(
    {
      name,
      short_name: name.length > 12 ? 'Analytics' : name,
      description: 'Visitors, sources and revenue for your websites.',
      start_url: '/',
      display: 'standalone',
      background_color: '#f4f5f7',
      theme_color: '#15171c',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    null,
    2,
  );
  return {
    name: 'site-webmanifest',
    configureServer(server) {
      server.middlewares.use('/site.webmanifest', (_req, res) => {
        res.setHeader('Content-Type', 'application/manifest+json');
        res.end(body);
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'site.webmanifest', source: body });
    },
  };
}

/** Link previews (WhatsApp, X, LinkedIn). They need a full image URL, so this only runs when VITE_APP_URL is set. */
function socialTags(name: string, url?: string): Plugin {
  return {
    name: 'social-tags',
    transformIndexHtml() {
      if (!url) return []; // ponytail: no host known, no image tags; relative og:image is ignored by every scraper
      const base = url.replace(/\/$/, '');
      const desc = 'Know who visits, where they come from, and what makes them stay. Simple, open-source website analytics.';
      const meta = (attr: 'property' | 'name', key: string, content: string) =>
        ({ tag: 'meta', attrs: { [attr]: key, content }, injectTo: 'head' as const });
      return [
        meta('property', 'og:url', base + '/'),
        meta('property', 'og:image', base + '/og.png'),
        meta('property', 'og:image:width', '1200'),
        meta('property', 'og:image:height', '630'),
        meta('property', 'og:image:alt', `${name} dashboard`),
        meta('name', 'twitter:card', 'summary_large_image'),
        meta('name', 'twitter:title', `${name}: less guessing, more understanding`),
        meta('name', 'twitter:description', desc),
        meta('name', 'twitter:image', base + '/og.png'),
      ];
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ROOT, 'VITE_');
  return {
    root: 'src/dashboard',
    // .env and .env.local live at the project root, next to package.json.
    envDir: ROOT,
    publicDir: '../../public',
    plugins: [
      react(),
      manifest(env.VITE_APP_NAME || 'Analytika'),
      socialTags(env.VITE_APP_NAME || 'Analytika', env.VITE_APP_URL),
    ],
    build: { outDir: '../../dist', emptyOutDir: true, chunkSizeWarningLimit: 1200 },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:8787',
          // Keep the browser's Host (localhost:5173). Sign-in only accepts requests whose Origin matches the
          // address they were sent to, and in development that's the dashboard's port, not the API's.
          changeOrigin: false,
        },
      },
    },
  };
});
