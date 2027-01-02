import type { NextConfig } from 'next';

const PRIVATE_HEADERS = [
  { key: 'Cache-Control', value: 'private, no-store' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Next.js 16 blocks dev assets from non-localhost hosts unless allowed.
  // Tests and local tools often open the dev server on 127.0.0.1; without this,
  // client bundles are blocked and the name search / sign-in form never hydrates.
  allowedDevOrigins: ['127.0.0.1'],
  async headers() {
    return [
      { source: '/account/:path*', headers: PRIVATE_HEADERS },
      { source: '/admin/:path*', headers: PRIVATE_HEADERS },
      { source: '/name-select', headers: PRIVATE_HEADERS },
      { source: '/sign-in', headers: PRIVATE_HEADERS },
      { source: '/sign-up', headers: PRIVATE_HEADERS },
      {
        source: '/sign-in',
        headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
      },
      {
        source: '/name-select',
        headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
      },
    ];
  },
};

export default nextConfig;
