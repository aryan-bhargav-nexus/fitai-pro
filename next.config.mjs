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
  // preview route used throughout Website Phases 1-9) redirects to wherever
  // HomeStoryExperience actually lives in production. Updated by the
  // homepage-gateway restructure to `/gyms` (that content moved off `/`,
  // which now hosts a two-path chooser gateway instead). Temporary (307),
  // not permanent (301), deliberately — reversible if the Founder wants to
  // roll back after live review. Promote to `permanent: true` once final.
  async redirects() {
    return [
      {
        source: '/home-preview',
        destination: '/gyms',
        permanent: false,
      },
    ]
  },
};

export default nextConfig;
