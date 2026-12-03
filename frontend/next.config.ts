import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  async rewrites() {
    const localApi = "http://127.0.0.1:8000";
    const deployedApi = "https://galini.ethiodeploy.app";
    const api = process.env.API_PROXY_TARGET || (
      process.env.NODE_ENV === "development" ? localApi : deployedApi
    );
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
};

export default nextConfig;
