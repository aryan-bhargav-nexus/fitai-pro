// Small, reusable disclaimer that makes it clear Vytal is an AI fitness
// assistant and NOT certified medical/health advice. Drop it near AI-generated
// plans, forms, and anywhere users act on the app's suggestions.
export default function MedicalDisclaimer({ className = '' }: { className?: string }) {
  return (
    <div
      className={`rounded-xl px-4 py-3 text-xs leading-relaxed ${className}`}
      style={{
        background: 'rgba(234,179,8,0.06)',
        border: '1px solid rgba(234,179,8,0.22)',
        color: 'rgba(255,255,255,0.6)',
      }}
    >
      <span style={{ color: '#eab308', fontWeight: 700 }}>Not medical advice.</span>{' '}
      Vytal is an AI fitness assistant — not a doctor, dietitian, or medical service. These plans and
      suggestions are for general fitness and informational purposes only and are not certified
      medical, nutritional, or health advice. Consult a qualified professional before acting on them,
      especially if you have a medical condition, injury, allergy, or take medication.
    </div>
  )
}
