import React, { useState } from 'react';
import { LEARNING_JOURNEY } from '../data/portfolioData';

interface DimensionSpec {
  id: string;
  label: string;
  note: string;
  image: string;
  alt: string;
  frameFilter: string;
  zoomClass: string;
  fitClass?: string;
}

const DIMENSIONS: DimensionSpec[] = [
  {
    id: 'design',
    label: '01 · Design',
    note: 'Visual clarity & form',
    image: '/assets/aistudio/DESIGN_0a521ff5.jpeg',
    alt: 'UI and UX design workstation displaying mobile wireframes and color systems',
    frameFilter: 'contrast(1.04) saturate(1.04)',
    zoomClass: 'scale-100',
  },
  {
    id: 'code',
    label: '02 · Code',
    note: 'Structured logic & speed',
    image: '/assets/aistudio/CODING_950b728c.jpeg',
    alt: 'Developer coding across dual monitors with mobile prototype on desk',
    frameFilter: 'contrast(1.05) saturate(1.02)',
    zoomClass: 'scale-100',
  },
  {
    id: 'apps',
    label: '03 · Apps',
    note: 'Fluid mobile touch',
    image: '/assets/aistudio/APPS_ac8190b1.jpeg',
    alt: 'Three floating mobile app interfaces showcasing Foodie, FitTrack, and ShopCart with 3D icons',
    frameFilter: 'contrast(1.04) saturate(1.04)',
    zoomClass: 'scale-100',
  },
  {
    id: 'motion',
    label: '04 · Motion',
    note: 'Responsive spatial feel',
    image: '/assets/aistudio/MOTION_755ab218.jpeg',
    alt: 'Motion design workstation displaying animated prototype timelines, keyframes, and floating 3D geometric shapes',
    frameFilter: 'contrast(1.04) saturate(1.04)',
    zoomClass: 'scale-100',
  },
  {
    id: 'launch',
    label: '05 · Launch',
    note: 'Ideas shipped live',
    image: '/assets/aistudio/WhatsApp_Image_2026-12-15_at_11.20.03_AM_a29c84d8.jpeg',
    alt: 'App and Website Launching Soon showcase displaying synchronized mobile and laptop interfaces',
    frameFilter: 'contrast(1.03) saturate(1.03)',
    zoomClass: 'scale-100',
    fitClass: 'object-contain',
  },
];

export const WhiteHolePaperSection: React.FC = () => {
  const [activeDimIdx, setActiveDimIdx] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);

  const activeDim = DIMENSIONS[activeDimIdx];

  return (
    <section
      id="vision"
      aria-label="Creative vision and future principles"
      className="scroll-mt-16 bg-[#F4F2ED] text-[#0B0B0B] pt-28 pb-20 sm:pt-32 sm:pb-28 border-b border-[#0B0B0B]/14"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
        {/* Top White-Hole Manifesto Split */}
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
          {/* Left: Editorial Craft Showcase Frame */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <figure className="relative w-full max-w-[480px] overflow-hidden rounded-2xl border border-[#0B0B0B]/16 bg-[#EAE7E0] p-2.5 shadow-[0_20px_50px_-24px_rgba(11,11,11,0.35)]">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#181614]">
                {imageFailed ? (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#23201C] to-[#0B0B0B] p-6 text-center text-[#F4F2ED]">
                    <p className="font-display text-lg font-semibold">
                      {activeDim.label} · {activeDim.note}
                    </p>
                  </div>
                ) : (
                  <>
                    {activeDim.fitClass === 'object-contain' && (
                      <img
                        aria-hidden="true"
                        src={activeDim.image}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-2xl"
                      />
                    )}
                    <img
                      key={activeDim.image}
                      src={activeDim.image}
                      alt={activeDim.alt}
                      referrerPolicy="no-referrer"
                      onError={() => setImageFailed(true)}
                      style={{ filter: activeDim.frameFilter }}
                      className={`relative z-10 h-full w-full ${
                        activeDim.fitClass === 'object-contain'
                          ? 'object-contain px-3 pt-2 pb-10'
                          : 'object-cover object-center'
                      } transition-all duration-300 ${activeDim.zoomClass}`}
                    />
                  </>
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-20 bg-gradient-to-t from-black/85 via-black/40 to-transparent"
                />

                <figcaption className="pointer-events-none absolute bottom-3 left-4 right-4 z-30 flex items-center justify-between font-mono-tabular text-[11px] uppercase tracking-[0.14em] text-[#F4F2ED]">
                  <span>CRAFT · {activeDim.id.toUpperCase()}</span>
                  <span>{activeDim.note}</span>
                </figcaption>
              </div>
            </figure>

            {/* 5 Dimension Switcher Buttons */}
            <div
              role="group"
              aria-label="Select creative dimension"
              className="mt-4 flex flex-wrap items-center justify-center gap-1.5"
            >
              {DIMENSIONS.map((dim, idx) => {
                const active = idx === activeDimIdx;
                return (
                  <button
                    key={dim.id}
                    type="button"
                    onClick={() => {
                      setImageFailed(false);
                      setActiveDimIdx(idx);
                    }}
                    aria-pressed={active}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0B0B0B] bg-[#0B0B0B] text-[#F4F2ED]'
                        : 'border-[#0B0B0B]/25 bg-transparent text-[#5A5853] hover:border-[#0B0B0B] hover:text-[#0B0B0B]'
                    }`}
                  >
                    {dim.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Chandan's Closing Manifesto */}
          <div className="lg:col-span-7">
            <p className="font-mono-tabular text-xs tracking-[0.16em] uppercase text-[#5A5853]">
              From an idea to a real project
            </p>
            <h2 className="mt-4 font-display italic text-4xl sm:text-6xl font-bold tracking-[-0.03em] leading-[1.03] text-[#0B0B0B] text-balance">
              {LEARNING_JOURNEY.closingHeadline}
            </h2>
            <p className="mt-4 font-display text-xl sm:text-2xl font-medium text-[#3A3935]">
              {LEARNING_JOURNEY.closingTagline}
            </p>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#4A4843]">
              {LEARNING_JOURNEY.closingNote}
            </p>

            <div className="mt-8">
              <a
                href="#contact"
                className="btn-paper-primary rounded-full px-6 py-3 text-sm font-semibold whitespace-nowrap shrink-0"
              >
                Begin your build →
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
