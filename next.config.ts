import type { NextConfig } from 'next';

const PRIVATE_HEADERS = [
  { key: 'Cache-Control', value: 'private, no-store' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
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
