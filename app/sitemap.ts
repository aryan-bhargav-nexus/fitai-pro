import type { MetadataRoute } from 'next'

const BASE = 'https://getvytal.in'

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date()
  const entries: { path: string; priority: number; freq: 'weekly' | 'monthly' }[] = [
    { path: '', priority: 1.0, freq: 'weekly' },
    { path: '/gyms', priority: 0.9, freq: 'weekly' },
    { path: '/trainers', priority: 0.8, freq: 'weekly' },
    { path: '/academies', priority: 0.8, freq: 'weekly' },
    { path: '/individuals', priority: 0.8, freq: 'weekly' },
    { path: '/demo', priority: 0.7, freq: 'monthly' },
    { path: '/about', priority: 0.5, freq: 'monthly' },
    { path: '/terms', priority: 0.3, freq: 'monthly' },
    { path: '/privacy', priority: 0.3, freq: 'monthly' },
    { path: '/login', priority: 0.4, freq: 'monthly' },
  ]
  return entries.map(e => ({
    url: `${BASE}${e.path}`,
    lastModified: now,
    changeFrequency: e.freq,
    priority: e.priority,
  }))
}
