/** @type {import('next').NextConfig} */
const nextConfig = {
  // Lets a second dev server (e.g. for tests) run without clobbering `.next`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Cloudinary resizing via a custom loader (see lib/image-loader.ts); no Vercel optimiser needed.
  images: { loader: 'custom', loaderFile: './lib/image-loader.ts' },
  // The collection was renamed. Keep old links, bookmarks and emails working.
  async redirects() {
    return [
      {
        source: '/shop',
        has: [{ type: 'query', key: 'category', value: 'supreme-edition' }],
        destination: '/shop?category=apex-edition',
        permanent: true,
      },
    ];
  },
  async headers() {
    // Browser protections.
    //
    // Enforced Content-Security-Policy: only directives that cannot break a page (no plugins,
    // no <base> hijack, never framed). The full script/style/connect allow-list below is sent
    // as Report-Only first: checkout loads Razorpay and Google scripts and the maps use blob
    // workers, so it must be watched in a real browser (DevTools console shows each violation)
    // before it replaces the enforced one. 'unsafe-inline' stays until nonces are introduced,
    // because Next.js emits inline bootstrap scripts.
    const apiOrigin = (process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_PRODUCTION_API_URL || 'https://ardernby-backend.onrender.com').replace(/\/+$/, '');
    const enforcedCsp = ["base-uri 'self'", "object-src 'none'", "frame-ancestors 'none'"].join('; ');
    const fullCsp = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self' https://api.razorpay.com",
      "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://accounts.google.com https://apis.google.com",
      "style-src 'self' 'unsafe-inline' https://accounts.google.com",
      "img-src 'self' data: blob: https://res.cloudinary.com https://images.pexels.com https://images.unsplash.com https://*.razorpay.com https://*.googleusercontent.com",
      "font-src 'self' data:",
      `connect-src 'self' ${apiOrigin} http://localhost:5000 https://api.razorpay.com https://lumberjack.razorpay.com https://accounts.google.com`,
      "frame-src https://api.razorpay.com https://checkout.razorpay.com https://accounts.google.com",
      "worker-src 'self' blob:",
    ].join('; ');
    const baseline = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
      { key: 'Content-Security-Policy', value: enforcedCsp },
      { key: 'Content-Security-Policy-Report-Only', value: fullCsp },
    ];
    const privateArea = [
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Cache-Control', value: 'no-store' },
    ];

    return [
      { source: '/:path*', headers: baseline },
      {
        source: '/admin/:path*',
        // The AI Agent page takes voice messages; the rest of the site keeps the microphone off.
        headers: [...privateArea, { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(self)' }],
      },
      { source: '/superadmin/:path*', headers: privateArea },
      { source: '/profile', headers: privateArea },
      { source: '/checkout', headers: privateArea },
      { source: '/orders/:path*', headers: privateArea },
    ];
  },
  webpack: (config, { dev }) => {
    // Windows: the persistent pack cache fails to rename files (EPERM/ENOENT),
    // leaving a stale cache that throws "Cannot read properties of undefined
    // (reading 'call')" / "app router not mounted" and stops all client JS.
    if (dev) config.cache = false;
    return config;
  },
};

module.exports = nextConfig;
