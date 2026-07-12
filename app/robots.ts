import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Keep app/product and API surfaces out of the index.
      disallow: ['/admin', '/api/', '/member-dashboard', '/gym-dashboard', '/onboard', '/reset-password', '/upgrade', '/home-preview'],
    },
    sitemap: 'https://getvytal.in/sitemap.xml',
    host: 'https://getvytal.in',
  }
}
