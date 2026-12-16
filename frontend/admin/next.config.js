/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.API_URL || "http://localhost:4000"}/api/:path*`,
      },
      {
        source: "/prize-images/:path*",
        destination: `${process.env.API_URL || "http://localhost:4000"}/prize-images/:path*`,
      },
    ];
  },
};
