'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { memberStory } from '@/lib/home-story/memberStory'
import DemoMemberBadge from '../shared/DemoMemberBadge'
import { StaggerGroup, StaggerItem } from '../shared/StaggerReveal'

// Controlled React recreation of the member profile + BCA summary (Part
// 26) — inspired by the real member dashboard's profile/assessment
// display, not a screenshot. Shows only enough to establish who Arjun is;
// BCA/assessment/workout/nutrition/check-in states are Phase 3, not here.

const GOAL_LABELS: Record<string, string> = {
  fat_loss: 'Fat Loss', muscle_gain: 'Muscle Gain', strength: 'Strength', fitness: 'Fitness',
}
const EXPERIENCE_LABELS: Record<string, string> = {
  beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced',
}
const DIET_LABELS: Record<string, string> = {
  vegetarian: 'Vegetarian', vegan: 'Vegan', eggetarian: 'Eggetarian', non_vegetarian: 'Non-Vegetarian',
}

export default function MemberProfileMock() {
  const reduceMotion = useReducedMotion()
  const { member, bca } = memberStory

  const profileFields = [
    { label: 'Goal', value: GOAL_LABELS[member.primaryGoal] },
    { label: 'Experience', value: EXPERIENCE_LABELS[member.trainingExperience] },
    { label: 'Availability', value: `${member.daysAvailable} days/week` },
    { label: 'Diet', value: DIET_LABELS[member.dietaryPreference] },
  ]

  const bcaFields = [
    { label: 'Body Fat', value: `${bca.bodyFatPercentage}%` },
    { label: 'Skeletal Muscle', value: `${bca.skeletalMuscleKg} kg` },
    { label: 'InBody Score', value: `${bca.inbodyScore}` },
  ]

  return (
    <motion.div
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.6 }}
      className="w-full max-w-md mx-auto rounded-2xl p-6"
      style={{ background: '#111', border: '1px solid #1a1a1a', boxShadow: '0 20px 60px rgba(0,0,0,0.4)' }}
      aria-label="Illustrative member profile preview"
    >
      <div className="flex items-center gap-3 mb-5">
        <div
          className="w-11 h-11 rounded-full flex items-center justify-center font-syne font-bold text-black shrink-0"
          style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }}
        >
          {member.name.split(' ').map(n => n[0]).join('')}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-white font-semibold">{member.name}</span>
            <DemoMemberBadge />
          </div>
          <div className="text-white/40 text-xs mt-0.5">Age {member.age}</div>
        </div>
      </div>

      <StaggerGroup className="grid grid-cols-2 gap-2.5 mb-5">
        {profileFields.map(f => (
          <StaggerItem key={f.label} className="rounded-xl p-3" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
            <div className="text-white/30 text-[10px] uppercase tracking-wider mb-1">{f.label}</div>
            <div className="text-white text-sm font-medium">{f.value}</div>
          </StaggerItem>
        ))}
      </StaggerGroup>

      <div className="text-white/30 text-[10px] uppercase tracking-wider mb-2">Body composition summary</div>
      <StaggerGroup className="grid grid-cols-3 gap-2.5">
        {bcaFields.map(f => (
          <StaggerItem key={f.label} className="rounded-xl p-3 text-center" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
            <div className="font-mono font-bold text-white text-sm">{f.value}</div>
            <div className="text-white/30 text-[9px] mt-1 leading-tight">{f.label}</div>
          </StaggerItem>
        ))}
      </StaggerGroup>
    </motion.div>
  )
}
