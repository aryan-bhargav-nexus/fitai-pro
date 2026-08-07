import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Keep app/product and API surfaces out of the index. Individual and
      // Personal Trainer are paused public products — their marketing and
      // signup routes redirect, but are also excluded from crawling/indexing.
      disallow: [
        '/admin', '/api/', '/member-dashboard', '/gym-dashboard', '/onboard', '/reset-password', '/upgrade', '/home-preview',
        '/individual', '/trainers', '/try', '/signup',
      ],
    },
    sitemap: 'https://getvytal.in/sitemap.xml',
    host: 'https://getvytal.in',
  }
}
