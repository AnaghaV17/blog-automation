import type { NextConfig } from "next";

// For GitHub Pages at a subpath (e.g. user.github.io/my-repo/), set
// NEXT_PUBLIC_BASE_PATH="/my-repo" in your GitHub Actions secrets.
// Leave it empty for local dev or a root domain (user.github.io).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  // Static export for GitHub Pages hosting.
  output: "export",
  trailingSlash: false,
  basePath,
  assetPrefix: basePath,
  images: {
    unoptimized: true, // required for static export (no image optimization server)
  },
};

export default nextConfig;
