import type { NextConfig } from "next";
const config: NextConfig = { poweredByHeader: false, async rewrites() { return [{source: '/api/v1/:path*', destination: `${process.env.AGENTSPHERE_API_ORIGIN || 'http://127.0.0.1:5010'}/api/v1/:path*`}]; } };
export default config;
