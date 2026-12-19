import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Content-Security-Policy for the built app. It lists only the origins the app uses:
// - 'self': the app bundle and the MediaPipe WASM runtime (copied into public/)
// - 'wasm-unsafe-eval': lets the browser compile the MediaPipe WebAssembly
// - storage.googleapis.com: the MediaPipe pose model download
// - fonts.googleapis.com / fonts.gstatic.com: Inter and Space Grotesk
// cdn.jsdelivr.net is no longer needed because MediaPipe is bundled from npm.
// frame-ancestors is ignored inside a <meta> tag, so anti-framing must be sent
// as an HTTP header by the host (see security-report.md).
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "connect-src 'self' https://storage.googleapis.com",
  "img-src 'self' data: blob:",
  "media-src 'self' blob: mediastream:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

// Add the CSP only to the production build. The Vite dev server injects an
// inline script for hot reload, which this policy would (correctly) block.
function cspMetaTag() {
  return {
    name: 'vizo-csp-meta',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    cspMetaTag(),
  ],
});
