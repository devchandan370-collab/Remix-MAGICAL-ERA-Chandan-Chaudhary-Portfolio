import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { LEARNING_JOURNEY } from '../data/portfolioData';

export const ServicesSection: React.FC = () => {
  const [hoveredIndex, setHoveredIndex] = useState<string>(LEARNING_JOURNEY.tracks[0].index);

  return (
    <section
      id="services"
      aria-label="Services and learning tracks"
      className="scroll-mt-16 border-b border-[#38BDF8]/18 bg-cerulean-rose-dark pt-24 pb-20 sm:pt-28 sm:pb-28"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
        {/* Header Row */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end pb-12 border-b border-[#38BDF8]/18">
          <div className="lg:col-span-7">
            <p className="font-mono-tabular text-xs tracking-[0.16em] uppercase text-[#38BDF8]">
              Services &amp; Craft
            </p>
            <h2 className="mt-3 font-display italic text-3xl sm:text-5xl font-bold tracking-[-0.025em] leading-[1.05] text-cerulean-rose text-balance pr-1">
              {LEARNING_JOURNEY.headline}
            </h2>
          </div>

          <div className="lg:col-span-5">
            <p className="text-sm sm:text-base leading-relaxed text-[#CBD5EA]">
              {LEARNING_JOURNEY.lead}
            </p>
          </div>
        </div>

        {/* Numbered Editorial Discipline Rows */}
        <ul className="divide-y divide-[#38BDF8]/14">
          {LEARNING_JOURNEY.tracks
            .filter((track) => track.index !== '04')
            .map((track, idx) => {
              const displayIndex = String(idx + 1).padStart(2, '0');
              const isHighlighted = hoveredIndex === track.index;
              return (
                <li
                  key={track.index}
                  onMouseEnter={() => setHoveredIndex(track.index)}
                  className="group py-7 sm:py-9 transition-colors"
                >
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-center">
                    <div className="md:col-span-2 font-mono-tabular text-xs tracking-[0.14em] text-[#38BDF8]">
                      {displayIndex} · DISCIPLINE
                    </div>

                    <div className="md:col-span-4">
                      <h3
                        className={`font-display text-2xl sm:text-3xl font-semibold tracking-tight transition-all duration-200 ${
                          isHighlighted ? 'text-[#FF4D94] translate-x-1.5' : 'text-[#EDEDED]'
                        }`}
                      >
                        {track.title}
                      </h3>
                    </div>

                    <div className="md:col-span-5">
                      <p className="text-sm sm:text-base text-[#CBD5EA] leading-relaxed">
                        {track.description}
                      </p>
                    </div>

                    <div className="md:col-span-1 flex md:justify-end">
                      <a
                        href="#contact"
                        aria-label={`Inquire about ${track.title}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#38BDF8]/40 text-[#38BDF8] transition-colors group-hover:border-[#FF4D94] group-hover:bg-[#FF2E7E] group-hover:text-white"
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                </li>
              );
            })}
        </ul>
      </div>
    </section>
  );
};
