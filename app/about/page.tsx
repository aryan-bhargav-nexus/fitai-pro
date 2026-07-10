import type { Metadata } from 'next'
import AboutContent from '@/components/landing/AboutContent'

export const metadata: Metadata = {
  title: 'About Vytal — Built from a Simple Question',
  description: 'Vytal makes personalised fitness guidance something every gym member can get. Founded by Aryan Bhargav to give coaches their time back.',
  alternates: { canonical: '/about' },
  openGraph: {
    title: 'About Vytal',
    description: 'Why we built an AI fitness assistant that makes personalization scale for gyms, trainers and academies.',
    url: 'https://getvytal.in/about',
  },
}

export default function AboutPage() {
  return <AboutContent />
}
