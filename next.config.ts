export default {
  outputFileTracingRoot: process.cwd(),
  devIndicators: false,
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/uploads/products/:file", destination: "/photo/:file" },
      ],
    };
  },
  serverExternalPackages: ["sharp", "mysql2"],
  experimental: { cpus: 2 },
};
