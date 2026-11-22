/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Keep repository instructions under project control rather than generating them in dev.
  agentRules: false,
  distDir: process.env.ORGANICE_AUTH_TEST === '1' ? '.next-auth-tests' : process.env.ORGANICE_BROWSER_TEST === '1' ? '.next-browser-tests' : '.next',
  ...(process.env.ORGANICE_BROWSER_TEST === '1' ? { typescript: { tsconfigPath: 'tsconfig.browser.json' } } : {}),
  // Isolated browser harnesses should compile current source rather than reuse
  // persisted dev tasks across fixture/build cycles (an observed cache panic).
  ...((process.env.ORGANICE_AUTH_TEST === '1' || process.env.ORGANICE_BROWSER_TEST === '1') ? { experimental: { turbopackFileSystemCacheForDev: false } } : {}),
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
