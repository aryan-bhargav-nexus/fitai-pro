import { memberStory } from '@/lib/home-story/memberStory'
import DemoMemberBadge from '../shared/DemoMemberBadge'
import { StaggerGroup, StaggerItem } from '../shared/StaggerReveal'

// Controlled recreation of the real member BCA/InBody results display —
// inspired by the actual member dashboard's assessment tab, not a
// screenshot. Fields verified against real inbody_reports columns
// (weight_kg, body_fat_percentage, smm_kg, visceral_fat, inbody_score).
//
// Website Phase 3.5: the 4 metric tiles and the InBody score now reveal in
// sequence (StaggerGroup/StaggerItem) rather than all at once — on mobile
// this is the mock's only source of internal motion (Part 5's audit found
// it previously had none), and the InBody score lands last as the tile's
// small payoff moment.
export default function BcaMock() {
  const { bca } = memberStory
  const fields = [
    { label: 'Weight', value: `${bca.weightKg} kg` },
    { label: 'Body Fat', value: `${bca.bodyFatPercentage}%` },
    { label: 'Skeletal Muscle', value: `${bca.skeletalMuscleKg} kg` },
    { label: 'Visceral Fat', value: `${bca.visceralFat}` },
  ]

  return (
    <div className="w-full max-w-md mx-auto rounded-2xl p-6" style={{ background: '#111', border: '1px solid #1a1a1a', boxShadow: '0 20px 60px rgba(0,0,0,0.4)' }}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-white/30 text-[11px] uppercase tracking-widest">Body Composition</span>
        <DemoMemberBadge />
      </div>
      <div className="text-white/70 text-sm mb-5">{memberStory.member.name}</div>

      <StaggerGroup className="grid grid-cols-2 gap-2.5 mb-4">
        {fields.map(f => (
          <StaggerItem key={f.label} className="rounded-xl p-3" style={{ background: '#0a0a0a', border: '1px solid #1a1a1a' }}>
            <div className="text-white/30 text-[10px] uppercase tracking-wider mb-1">{f.label}</div>
            <div className="font-mono text-white font-bold text-base">{f.value}</div>
          </StaggerItem>
        ))}
      </StaggerGroup>

      <StaggerGroup>
        <StaggerItem className="rounded-xl p-4 text-center" style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.2)' }}>
          <div className="font-mono font-black text-3xl" style={{ color: '#3B82F6' }}>{bca.inbodyScore}</div>
          <div className="text-white/40 text-[11px] uppercase tracking-wider mt-1">InBody Score</div>
        </StaggerItem>
      </StaggerGroup>
    </div>
  )
}
