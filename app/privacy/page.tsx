import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Privacy Policy — Vytal',
  description: 'How Vytal collects, uses and protects your data.',
}

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="font-syne font-bold text-xl text-white mt-10 mb-3">{children}</h2>
}
function P({ children }: { children: React.ReactNode }) {
  return <p className="text-white/60 text-sm leading-relaxed mb-3">{children}</p>
}
function LI({ children }: { children: React.ReactNode }) {
  return <li className="text-white/60 text-sm leading-relaxed mb-1.5">{children}</li>
}

export default function PrivacyPage() {
  return (
    <div className="min-h-screen" style={{ background: '#000' }}>
      <div className="max-w-3xl mx-auto px-6 py-16">
        <Link href="/" className="font-syne font-black text-2xl" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Vytal</Link>

        <h1 className="font-syne font-black text-3xl md:text-4xl text-white mt-8 mb-2">Privacy Policy</h1>
        <p className="text-white/40 text-sm mb-8">Last updated: July 2026</p>

        <div className="rounded-xl p-4 mb-8 text-sm" style={{ background: 'rgba(234,179,8,0.08)', border: '1px solid rgba(234,179,8,0.3)', color: '#FCD34D' }}>
          Interim version. This policy is a working draft published for early use and is pending final legal review. A definitive version will replace this page.
        </div>

        <P>This Privacy Policy explains how Vytal (&quot;Vytal&quot;, &quot;we&quot;, &quot;us&quot;) collects, uses, shares and protects your personal data when you use our Service. We aim to handle your data in line with applicable Indian law, including the Digital Personal Data Protection Act, 2023 (&quot;DPDP Act&quot;). By using the Service you consent to the practices described here.</P>

        <H>1. Data we collect</H>
        <ul className="list-disc pl-5 mb-3">
          <LI><strong className="text-white/80">Account data:</strong> name, email address, password (stored securely, in hashed form by our authentication provider).</LI>
          <LI><strong className="text-white/80">Health &amp; fitness data:</strong> body-composition (InBody) metrics such as weight, body-fat %, muscle mass, BMI and BMR; age, gender, goals, training experience and activity.</LI>
          <LI><strong className="text-white/80">Sensitive inputs:</strong> allergies, dietary preferences and any self-reported medical considerations or injuries you choose to provide.</LI>
          <LI><strong className="text-white/80">Payment data:</strong> handled directly by our payment processor, Razorpay. We do not store your full card or bank details.</LI>
          <LI><strong className="text-white/80">Usage data:</strong> basic technical and interaction data needed to operate, secure and improve the Service.</LI>
        </ul>

        <H>2. How we use your data</H>
        <ul className="list-disc pl-5 mb-3">
          <LI>To generate your personalised plans, assessments and AI coaching.</LI>
          <LI>To create and manage your account, subscription and billing.</LI>
          <LI>To operate, secure, maintain and improve the Service.</LI>
          <LI>To communicate with you about your account, updates and support.</LI>
          <LI>To comply with legal obligations and enforce our Terms.</LI>
        </ul>

        <H>3. Legal basis and consent</H>
        <P>We process your personal data on the basis of the consent you give when you sign up and provide information, and where processing is necessary to provide the Service you have requested or to meet a legal obligation. Because health and dietary information can be sensitive, you provide it voluntarily and consent to its use for generating your plans. You can withdraw consent at any time (see Your rights), though this may mean we can no longer provide parts of the Service.</P>

        <H>4. How we share data</H>
        <P>We do not sell your personal data. We share it only with trusted service providers that help us run the Service, and only as needed:</P>
        <ul className="list-disc pl-5 mb-3">
          <LI><strong className="text-white/80">Google</strong> — to generate AI plans and assessments from the data you provide.</LI>
          <LI><strong className="text-white/80">Supabase</strong> — database and authentication.</LI>
          <LI><strong className="text-white/80">Vercel</strong> — application hosting.</LI>
          <LI><strong className="text-white/80">Razorpay</strong> — payment processing.</LI>
          <LI><strong className="text-white/80">Resend</strong> — sending account, plan-ready and support-related emails on our behalf.</LI>
          <LI><strong className="text-white/80">Your organisation</strong> — if you are added by a gym, academy or trainer, that organisation and its staff can access the plans and data associated with your account with them.</LI>
        </ul>
        <P>We may also disclose data where required by law, to protect our rights, or in connection with a business transfer.</P>

        <H>5. Data retention</H>
        <P>We keep your personal data for as long as your account is active or as needed to provide the Service, comply with our legal obligations, resolve disputes and enforce our agreements. When no longer required, we will delete or anonymise it.</P>

        <H>6. Security</H>
        <P>We use reasonable technical and organisational measures to protect your data, including encryption in transit and access controls. However, no method of transmission or storage is completely secure, and we cannot guarantee absolute security.</P>

        <H>7. Your rights</H>
        <P>Subject to applicable law, you may request to access, correct or update your data, request deletion of your data, or withdraw your consent. You may also nominate another person to exercise your rights in the event of death or incapacity, and you may raise a grievance. To exercise any of these, contact us using the details below.</P>

        <H>8. Children</H>
        <P>The Service is intended solely for adults aged 18 and over. It is not directed to anyone under 18, and people under 18 are not permitted to create an account or use the Service. We do not knowingly collect or process the personal data of anyone under 18. If we become aware that we have collected such data, we will delete it and close the account. If you believe a person under 18 has provided us data, please contact us and we will take appropriate steps.</P>

        <H>9. Cookies</H>
        <P>We use only essential cookies and similar technologies needed to keep you signed in and to operate the Service securely.</P>

        <H>10. International processing</H>
        <P>Your data may be processed on the infrastructure of our service providers, which may be located outside India. Where this occurs, we take steps intended to ensure your data remains protected in line with applicable law.</P>

        <H>11. Grievance / contact</H>
        <P>For any questions, requests or complaints about your data or this policy, contact our grievance contact at cpt.aryanbhargav@gmail.com. We will respond within the timelines required by applicable law.</P>

        <H>12. Changes to this policy</H>
        <P>We may update this policy from time to time. Material changes will be reflected by updating the date above. Continued use of the Service after changes take effect constitutes acceptance of the updated policy.</P>

        <div className="mt-12 flex gap-6 text-sm">
          <Link href="/terms" className="text-white/50 hover:text-white">Terms &amp; Conditions</Link>
          <Link href="/" className="text-white/50 hover:text-white">Back to home</Link>
        </div>
      </div>
    </div>
  )
}
