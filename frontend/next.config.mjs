/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingRoot: process.cwd(),
  async rewrites() {
    const localApi = "http://127.0.0.1:8000";
    const api = process.env.API_PROXY_TARGET || localApi;
    if (process.env.NODE_ENV === "production" && !process.env.API_PROXY_TARGET) {
      throw new Error("API_PROXY_TARGET must be set to the deployed Galini API URL for production builds.");
    }
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
};
export default nextConfig;
