/** @type {import('next').NextConfig} */
const { networkInterfaces } = require('node:os');

const isProd = process.env.NODE_ENV === 'production';

function getDevAllowedOrigins() {
  const origins = new Set([
    'localhost',
    '**.localhost',
    '127.0.0.1',
    '192.168.*.*',
    '10.*.*.*',
    '172.*.*.*',
    '*.local',
  ]);
  try {
    for (const entries of Object.values(networkInterfaces())) {
      for (const entry of entries || []) {
        if (entry && entry.family === 'IPv4' && entry.address) {
          origins.add(entry.address);
        }
      }
    }
  } catch {
    // Ignore environments without network interface access.
  }
  return Array.from(origins);
}

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: http: data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' https:${isProd ? '' : ' ws: wss:'}`,
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Keep repository instructions under project control rather than generating them in dev.
  agentRules: false,
  ...(isProd ? {} : { allowedDevOrigins: getDevAllowedOrigins() }),
  distDir: process.env.ORGANICE_AUTH_TEST === '1' ? '.next-auth-tests' : process.env.ORGANICE_BROWSER_TEST === '1' ? '.next-browser-tests' : '.next',
  ...(process.env.ORGANICE_BROWSER_TEST === '1' ? { typescript: { tsconfigPath: 'tsconfig.browser.json' } } : {}),
  // Isolated browser harnesses should compile current source rather than reuse
  // persisted dev tasks across fixture/build cycles (an observed cache panic).
  ...((process.env.ORGANICE_AUTH_TEST === '1' || process.env.ORGANICE_BROWSER_TEST === '1') ? { experimental: { turbopackFileSystemCacheForDev: false } } : {}),
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: cspDirectives },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
          ...(isProd ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'api.dicebear.com',
      },
    ],
  },
};

module.exports = nextConfig;
