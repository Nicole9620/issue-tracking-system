// Production: static export (frontend/out) that the Express server serves next to the API.
// Development: `npm run dev` on :3001 proxies /api to the Express server on :3000.
const dev = process.env.NODE_ENV !== 'production';

/** @type {import('next').NextConfig} */
const config = dev
  ? {
      async rewrites() {
        return [{ source: '/api/:path*', destination: `${process.env.API_URL || 'http://localhost:3000'}/api/:path*` }];
      },
    }
  : { output: 'export' };

export default config;
