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
  // Website Phase 10 production switch: /home-preview (the internal
  // preview route used throughout Website Phases 1-9) now redirects to the
  // real production homepage at `/`. Temporary (307), not permanent (301),
  // deliberately — this is the first production switch of the new site;
  // a temporary redirect is fully reversible (browsers won't aggressively
  // cache it) if the Founder wants to roll back after live review, whereas
  // a permanent redirect would be harder to undo. Promote to `permanent:
  // true` once the switch is confirmed final. The old Phase 3
  // `Cache-Control: no-store` header on this path is no longer needed now
  // that the route no longer renders content of its own to go stale.
  async redirects() {
    return [
      {
        source: '/home-preview',
        destination: '/',
        permanent: false,
      },
    ]
  },
};

export default nextConfig;
