// Vytal Individual — Phase 5 Part 10: the 8-stop product walkthrough.
//
// Each step targets a stable `data-tour="..."` attribute on a real element
// (never a pixel position or pixel offset), so the tour survives layout and
// copy changes. Several steps live on different routes — ProductTourOverlay
// navigates between them and waits for the target element to mount before
// positioning its spotlight.
export interface ProductTourStep {
  id: string
  route: string
  selector: string
  title: string
  body: string
}

export const PRODUCT_TOUR_STEPS: ProductTourStep[] = [
  {
    id: 'home',
    route: '/individual/app',
    selector: '[data-tour="home-overview"]',
    title: 'Home',
    body: 'Everything that matters today — your plan, check-ins, and reminders — starts here.',
  },
  {
    id: 'training',
    route: '/individual/app/training',
    selector: '[data-tour="training-overview"]',
    title: 'Training',
    body: 'Your Split A/B training block, built around your equipment. Ask VYRA to swap anything that doesn’t work for you.',
  },
  {
    id: 'nutrition',
    route: '/individual/app/nutrition',
    selector: '[data-tour="nutrition-overview"]',
    title: 'Nutrition',
    body: 'Daily targets and meals matched to your goal — with allergens screened out automatically.',
  },
  {
    id: 'progress',
    route: '/individual/app/progress',
    selector: '[data-tour="progress-overview"]',
    title: 'Progress',
    body: 'Your body composition trend over time, once you’ve logged a scan or two.',
  },
  {
    id: 'insights',
    route: '/individual/app/insights',
    selector: '[data-tour="insights-overview"]',
    title: 'Insights',
    body: 'As Vytal learns more about you, this is where it will explain what your trends mean — always traceable to real evidence.',
  },
  {
    id: 'vyra',
    route: '/individual/app',
    selector: '[data-tour="vyra-trigger"]',
    title: 'VYRA',
    body: 'Your AI companion. Ask it anything about your plan, or propose a change — nothing is ever applied without your confirmation.',
  },
  {
    id: 'bca',
    route: '/individual/app/bca',
    selector: '[data-tour="bca-overview"]',
    title: 'Body Composition Analysis',
    body: 'Optional, but it sharpens your plan. Upload a report whenever you have one — no pressure to do it now.',
  },
  {
    id: 'settings',
    route: '/individual/app/settings',
    selector: '[data-tour="settings-overview"]',
    title: 'Settings',
    body: 'Manage your account, and replay this tour — or the Home Screen walkthrough — any time from here.',
  },
]
