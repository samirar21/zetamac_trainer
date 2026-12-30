import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const DEFAULT_SITE_URL = 'https://zetamac-trainer-five.vercel.app';

/** The public address, without a trailing slash. "twelvetens.com" and "https://twelvetens.com/" both work. */
export function siteUrl(value: string | undefined): string {
  const v = value?.trim() || DEFAULT_SITE_URL;
  try {
    return new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).origin;
  } catch {
    throw new Error(`VITE_SITE_URL is not a web address: "${v}". Use something like https://twelvetens.com`);
  }
}

/** Fill in the site's address in index.html, for link previews and search engines. */
function siteAddress(): Plugin {
  let url = '';
  return {
    name: 'site-address',
    configResolved(config) {
      url = siteUrl(config.env.VITE_SITE_URL as string | undefined);
    },
    transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE_URL%', url) },
  };
}

/** Preload the self-hosted font, so the first paint already uses it. */
function preloadFonts(): Plugin {
  return {
    name: 'preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const files = Object.keys(ctx.bundle ?? {}).filter((f) => /encode-sans-latin-standard-normal.*\.woff2$/.test(f));
        return files.map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${f}`, crossorigin: '' }, injectTo: 'head' as const }));
      },
    },
  };
}

/** Vercel serves 404.html, with a real 404 status, for any address that isn't a page. The app then draws its own message. */
function notFoundPage(): Plugin {
  return {
    name: 'not-found-page',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_opts, bundle) {
        const index = bundle['index.html'];
        if (index?.type !== 'asset') return this.error('index.html is missing from the bundle, so 404.html cannot be made');
        const html = String(index.source).replace(/<title>[^<]*<\/title>/, '<title>Page not found | twelvetens</title>\n    <meta name="robots" content="noindex" />');
        this.emitFile({ type: 'asset', fileName: '404.html', source: html });
      },
    },
  };
}

export default defineConfig({
  plugins: [
    siteAddress(),
    preloadFonts(),
    notFoundPage(),
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        // No `id`, and start_url stays "/": together they identify the app, so changing either would make
        // copies people have already installed a different app.
        name: 'twelvetens',
        short_name: 'twelvetens',
        description: 'Timed arithmetic at Zetamac’s default settings, with drills built from the problems you’re slow on.',
        theme_color: '#0F1E33',
        background_color: '#0F1E33',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/pwa-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
        globIgnores: ['og.png', '404.html'],
        navigateFallback: '/index.html',
        // Never cache Supabase API traffic.
        navigateFallbackDenylist: [/^\/auth/, /^\/rest/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: { target: 'es2022', sourcemap: false },
});
