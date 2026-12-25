export default {
  devIndicators: false,
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/uploads/products/:file", destination: "/photo/:file" },
      ],
    };
  },
  serverExternalPackages: ["sharp"],
  experimental: { cpus: 2 },
};
