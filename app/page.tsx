import Navbar from "@/components/landing/Navbar";
import HeroSection from "@/components/landing/HeroSection";
import MarqueeBar from "@/components/landing/MarqueeBar";
import ProblemSection from "@/components/landing/ProblemSection";
import SolutionSection from "@/components/landing/SolutionSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import HowItWorks from "@/components/landing/HowItWorks";
import StatsSection from "@/components/landing/StatsSection";
import ForGymsSection from "@/components/landing/ForGymsSection";
import DemoCTA from "@/components/landing/DemoCTA";
import Footer from "@/components/landing/Footer";

export default function LandingPage() {
  return (
    <main className="bg-background">
      <Navbar />
      <HeroSection />
      <MarqueeBar />
      <ProblemSection />
      <SolutionSection />
      <FeaturesSection />
      <HowItWorks />
      <StatsSection />
      <ForGymsSection />
      <DemoCTA />
      <Footer />
    </main>
  );
}
