// Product-side labels that let one shared UI adapt to each audience.
export type OrgAudience = 'gym' | 'academy' | 'trainer' | 'individual'

export interface AudienceLabels {
  member: string        // singular for a person being trained
  members: string       // plural
  addMember: string     // button
  ownerRole: string     // label for the account owner
  orgWord: string       // word for the organisation
  onboardTitle: string  // onboarding hero copy
  accent: string        // accent colour for the audience
}

export const audienceLabels: Record<OrgAudience, AudienceLabels> = {
  gym: {
    member: 'Member', members: 'Members', addMember: 'Add Member',
    ownerRole: 'Gym Owner', orgWord: 'Gym',
    onboardTitle: 'Tell us your goals', accent: '#3B82F6',
  },
  academy: {
    member: 'Athlete', members: 'Athletes', addMember: 'Add Athlete',
    ownerRole: 'Coach', orgWord: 'Academy',
    onboardTitle: 'Athlete profile', accent: '#3B82F6',
  },
  trainer: {
    member: 'Client', members: 'Clients', addMember: 'Add Client',
    ownerRole: 'Trainer', orgWord: 'Practice',
    onboardTitle: 'Client profile', accent: '#3B82F6',
  },
  individual: {
    member: 'You', members: 'You', addMember: 'Add',
    ownerRole: 'You', orgWord: 'Vytal',
    onboardTitle: 'Build your plan', accent: '#3B82F6',
  },
}

export const getLabels = (audience?: string | null): AudienceLabels =>
  audienceLabels[(audience as OrgAudience) || 'gym'] || audienceLabels.gym
