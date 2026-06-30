/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    // Lint locally / in CI - don't let lint warnings or errors block production deploys.
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
    ],
  },
  experimental: {
    serverComponentsExternalPackages: ['@google/generative-ai'],
  },
};

export default nextConfig;
