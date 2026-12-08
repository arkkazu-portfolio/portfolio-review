import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  allowedDevOrigins: ['profile.localhost'],
  reactStrictMode: true,
  experimental: { cpus: 2 },
};

export default config;
