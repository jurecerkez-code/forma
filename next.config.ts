import path from 'node:path';
import type { NextConfig } from 'next';

// Sve sto stranica smije ucitati. Supabase je jedini vanjski izvor podataka:
// slike check-ina dolaze kao potpisani linkovi iz Supabase storagea.
// U razvoju React treba eval za poruke o greskama; u produkciji ga nema.
// wasm-unsafe-eval pusta samo WebAssembly (skener barkoda na iPhoneu), ne i eval.
const razvoj = process.env.NODE_ENV === 'development';

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${razvoj ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join('; ');

const config: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.resolve(import.meta.dirname),
  poweredByHeader: false,
  // Dijeljenje s drugim ljudima je uklonjeno; stari linkovi vode na profil.
  // Nalog se sad zove Profil; stare adrese i oznake u Fitbit povratku ostaju zive.
  async redirects() {
    return [
      { source: '/nalog', destination: '/profil', permanent: true },
      { source: '/ljudi', destination: '/profil', permanent: true },
      { source: '/u/:id*', destination: '/profil', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
        ],
      },
    ];
  },
  // Domain code uses explicit .js specifiers so plain Node and vitest can run it.
  webpack(cfg) {
    cfg.resolve.extensionAlias = {
      '.js': ['.ts', '.tsx', '.js'],
      '.mjs': ['.mts', '.mjs'],
      '.cjs': ['.cts', '.cjs'],
    };
    return cfg;
  },
};

export default config;
