import React, { Suspense, useEffect, useState } from 'react';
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

const AdminSecurityPortal = React.lazy(() =>
  import('./components/AdminSecurityPortal').then((mod) => ({ default: mod.AdminSecurityPortal })),
);

export default function App() {
  const isAdminRoute =
    typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/admin';
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    if (isAdminRoute) return;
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
  }, [isAdminRoute]);

  if (isAdminRoute) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#02040d]" />}>
        <AdminSecurityPortal />
      </Suspense>
    );
  }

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
          className="border-b border-[#38BDF8]/18 bg-cerulean-rose-dark py-20 sm:py-28"
        >
          <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
            <p className="font-mono-tabular text-xs tracking-[0.16em] uppercase text-[#38BDF8]">
              Approach
            </p>
            <p className="mt-5 max-w-4xl font-display text-2xl sm:text-4xl lg:text-[42px] font-medium tracking-tight leading-[1.2] text-[#EDEDED] text-balance">
              <span className="text-[#38BDF8]">{VISION_STATEMENTS[0]}</span>{' '}
              {VISION_STATEMENTS[1]}{' '}
              <span className="text-[#FF4D94]">{VISION_STATEMENTS[3]}</span>{' '}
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
