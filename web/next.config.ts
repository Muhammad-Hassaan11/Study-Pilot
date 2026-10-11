import type { NextConfig } from 'next';
const config: NextConfig = {
  devIndicators: false,
  distDir: process.env.STUDYPILOT_BUILD_DIR || '.next',
  outputFileTracingIncludes: {
    '/api/study{,/**}': ['scripts/study-pdf-worker.mjs', 'node_modules/pdfjs-dist/{package.json,legacy/build/**,standard_fonts/**,cmaps/**,wasm/**}', 'node_modules/@napi-rs/canvas*/**/*'],
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ] }];
  },
};
export default config;
