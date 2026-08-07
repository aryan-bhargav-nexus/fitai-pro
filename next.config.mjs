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
  // Phase 4 production audit — baseline security headers. No CSP here
  // deliberately: this app dynamically loads the Razorpay Checkout script/
  // iframe (app/upgrade, app/get-started) and Next.js itself relies on
  // inline hydration scripts, so a CSP tight enough to be worth adding needs
  // to be built and verified against a real browser session (Razorpay's
  // domains, Supabase's storage/realtime domains, style-src for the many
  // inline `style={{}}` usages) rather than guessed here — tracked as a
  // follow-up, not shipped un-verified.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
        ],
      },
    ]
  },
};

export default nextConfig;
