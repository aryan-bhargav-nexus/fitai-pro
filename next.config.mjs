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
  // /home-preview is an internal, rapidly-iterating website-in-progress
  // route reviewed repeatedly across many phases. Website Phase 3's
  // desktop/mobile discrepancy investigation found no code path that could
  // render different content per device — the leading hypothesis is a
  // stale browser/CDN cache of an earlier deployment. This header removes
  // that entire class of confusion going forward; it does not affect any
  // other route.
  async headers() {
    return [
      {
        source: '/home-preview',
        headers: [{ key: 'Cache-Control', value: 'no-store, must-revalidate' }],
      },
    ]
  },
};

export default nextConfig;
