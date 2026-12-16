import { AdaptiveLearning } from "@/components/landing/AdaptiveLearning";
import { Features } from "@/components/landing/Features";
import { FinalCta } from "@/components/landing/FinalCta";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { LearningWorld } from "@/components/landing/LearningWorld";
import { Marquee } from "@/components/landing/Marquee";

export default function LandingPage() {
  return (
    <>
      <Hero />
      <Marquee />
      <HowItWorks />
      <Features />
      <LearningWorld />
      <AdaptiveLearning />
      <FinalCta />
    </>
  );
}
