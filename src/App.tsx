import { useEffect, useState } from 'react';
import { VISION_STATEMENTS } from './data/portfolioData';
import { computeScrollProgress } from './utils/portfolioLogic';
import { Navbar } from './components/Navbar';
import { CustomCursor } from './components/CustomCursor';
import { BlackHoleHero } from './components/BlackHoleHero';
import { ObserverStage } from './components/ObserverStage';
import { ServicesSection } from './components/ServicesSection';
import { WorkShowcase } from './components/WorkShowcase';
import { WhiteHolePaperSection } from './components/WhiteHolePaperSection';
import { FinalAboutAndContact } from './components/FinalAboutAndContact';

export default function App() {
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      setScrollProgress(computeScrollProgress(window.scrollY, maxScroll));
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-screen bg-black text-[#EDEDED]">
      <CustomCursor />
      <Navbar />

      <main>
        {/* 1. Real-Time WebGL Black Hole Hero with User Statement */}
        <BlackHoleHero scrollProgress={scrollProgress} />

        {/* 2. Minimalist Approach Manifesto Break */}
        <section
          aria-label="Approach"
          className="border-b border-[#EDEDED]/14 bg-black py-20 sm:py-28"
        >
          <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
            <p className="font-mono-tabular text-xs tracking-[0.16em] uppercase text-[#8A8A8A]">
              Approach
            </p>
            <p className="mt-5 max-w-4xl font-display text-2xl sm:text-4xl lg:text-[42px] font-medium tracking-tight leading-[1.2] text-[#EDEDED] text-balance">
              {VISION_STATEMENTS[0]} {VISION_STATEMENTS[1]} {VISION_STATEMENTS[3]}{' '}
              {VISION_STATEMENTS[5]}
            </p>
          </div>
        </section>

        {/* 3. Interactive Light Beam & Cubes Observer Stage + 3 Inspiring Quotes */}
        <ObserverStage />

        {/* 4. Numbered Editorial Services & Learning Tracks */}
        <ServicesSection />

        {/* 5. Interactive Work Showcase & Lightbox Archive (No personal photos) */}
        <WorkShowcase />

        {/* 6. Dramatic Paper Inversion ("White Hole") + Kaleidoscope + 6 Vision Principles */}
        <WhiteHolePaperSection />

        {/* 7. Final Section: Personal Statement + ONE Personal Portrait + Contact Footer */}
        <FinalAboutAndContact />
      </main>
    </div>
  );
}
