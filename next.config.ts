import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg", "web-push"],
  images: { unoptimized: true },
  // Runtime-read files must ship with every serverless function bundle.
  outputFileTracingIncludes: {
    "/*": ["./drizzle/**/*", "./node_modules/@electric-sql/pglite/dist/**/*", "./src/db/demo-data.tar.gz"],
  },
};

export default nextConfig;
