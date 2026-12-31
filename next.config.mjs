import { networkInterfaces } from 'node:os';

// This computer's own addresses, so a phone on the same Wi-Fi gets live updates from `next dev`. Development only.
const lan = Object.values(networkInterfaces())
  .flat()
  .filter((i) => i?.family === 'IPv4' && !i.internal)
  .map((i) => i.address);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,
  turbopack: {},
  allowedDevOrigins: lan,

  async redirects() {
    return [
      {
        source: '/:path*',
        has: [
          {
            type: 'host',
            value: 'anshveersingh.vercel.app',
          },
        ],
        destination: 'https://anshveersingh.in/:path*',
        permanent: false, // CRITICAL FIX: This makes it temporary
      },
    ];
  },
};

export default nextConfig;