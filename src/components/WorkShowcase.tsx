import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Maximize2, X } from 'lucide-react';
import {
  ARCHITECTURE_SHOWCASES,
  GALLERY_ITEMS,
} from '../data/portfolioData';
import { filterByCategory, formatEditorialIndex } from '../utils/portfolioLogic';

type WorkFilter = 'all' | 'ai-saas' | '3d-creative' | 'brand-fintech' | 'visual-lab';

interface UnifiedWorkItem {
  id: string;
  category: Exclude<WorkFilter, 'all'>;
  title: string;
  subtitle: string;
  image: string;
  summary: string;
  deliverables: string[];
}

const REMOVED_WORK_IDS = new Set([
  'arch-mobile-suite',
  'gal-comp-1',
  'gal-app-1',
  'gal-ai-1',
]);

const UNIFIED_WORK: UnifiedWorkItem[] = [
  ...ARCHITECTURE_SHOWCASES.filter((item) => !REMOVED_WORK_IDS.has(item.id)).map((item) => ({
    id: item.id,
    category: item.category,
    title: item.name,
    subtitle: item.styleLabel,
    image: item.image,
    summary: item.summary,
    deliverables: item.deliverables,
  })),
  ...GALLERY_ITEMS.slice(0, 4)
    .filter((gal) => !REMOVED_WORK_IDS.has(gal.id))
    .map((gal) => ({
      id: gal.id,
      category: 'visual-lab' as const,
      title: gal.title,
      subtitle: gal.subtitle,
      image: gal.src,
      summary:
        'Visual concept and interface craft exploring high-contrast dark mode geometry, mobile UI systems, and futuristic code architecture.',
      deliverables: ['Visual Direction', 'Interface Craft', 'Digital Concept'],
    })),
];

const WORK_FILTERS: { id: WorkFilter; label: string }[] = [
  { id: 'all', label: 'All Works' },
  { id: 'ai-saas', label: 'AI & SaaS' },
  { id: '3d-creative', label: '3D & Creative' },
  { id: 'brand-fintech', label: 'Brand & Fintech' },
  { id: 'visual-lab', label: 'Visual Lab' },
];

export const WorkShowcase: React.FC = () => {
  const [filter, setFilter] = useState<WorkFilter>('all');
  const [selectedId, setSelectedId] = useState<string>(UNIFIED_WORK[0].id);
  const [lightboxItem, setLightboxItem] = useState<UnifiedWorkItem | null>(null);

  const visibleItems = filterByCategory(UNIFIED_WORK, filter);
  const activeItem =
    visibleItems.find((item) => item.id === selectedId) || visibleItems[0] || UNIFIED_WORK[0];
  const activeIndex = Math.max(
    0,
    visibleItems.findIndex((item) => item.id === activeItem.id),
  );

  useEffect(() => {
    if (!lightboxItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxItem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxItem]);

  return (
    <section
      id="work"
      aria-label="Selected work and digital architectures"
      className="scroll-mt-16 border-b border-[#EDEDED]/14 bg-black pt-24 pb-20 sm:pt-28 sm:pb-28"
    >
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
        {/* Header + Filter Controls */}
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between pb-10 border-b border-[#EDEDED]/14">
          <div>
            <div className="flex items-center gap-4 font-mono-tabular text-xs tracking-[0.16em] uppercase text-[#8A8A8A]">
              <span>Work · Capabilities</span>
              <span aria-hidden="true">/</span>
              <span data-testid="work-counter">
                {formatEditorialIndex(activeIndex, visibleItems.length)}
              </span>
            </div>
            <h2 className="mt-3 font-display text-3xl sm:text-5xl font-bold tracking-[-0.025em] text-[#EDEDED]">
              Selected Architectures &amp; Concepts
            </h2>
          </div>

          <div
            role="group"
            aria-label="Filter work by category"
            className="flex flex-wrap items-center gap-1.5"
          >
            {WORK_FILTERS.map((tab) => {
              const isSelected = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFilter(tab.id);
                    const nextList = filterByCategory(UNIFIED_WORK, tab.id);
                    if (nextList.length > 0) setSelectedId(nextList[0].id);
                  }}
                  aria-pressed={isSelected}
                  className={`rounded-full px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#EDEDED] text-black'
                      : 'border border-[#EDEDED]/18 text-[#9E9E9E] hover:border-[#EDEDED]/50 hover:text-[#EDEDED]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Split Editorial Work Stage: Left Numbered List, Right Live Featured Preview */}
        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left: Numbered Index List */}
          <div className="lg:col-span-5 divide-y divide-[#EDEDED]/12 border-t border-b border-[#EDEDED]/12">
            {visibleItems.map((item, idx) => {
              const isCurrent = item.id === activeItem.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  onMouseEnter={() => setSelectedId(item.id)}
                  aria-pressed={isCurrent}
                  className={`w-full flex items-center justify-between gap-4 py-4 px-2 text-left transition-colors cursor-pointer ${
                    isCurrent ? 'text-[#EDEDED] bg-white/[0.03]' : 'text-[#8A8A8A] hover:text-[#D4D4D4]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono-tabular text-xs shrink-0">
                        {formatEditorialIndex(idx)}
                      </span>
                      <span className="font-display text-base sm:text-lg font-semibold truncate">
                        {item.title}
                      </span>
                    </div>
                    <p className="mt-1 pl-7 text-xs text-[#7D7D7D] truncate">{item.subtitle}</p>
                  </div>

                  <ArrowUpRight
                    className={`h-4 w-4 shrink-0 transition-opacity ${
                      isCurrent ? 'opacity-100 text-[#EDEDED]' : 'opacity-30'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Right: Featured Preview Card */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-[#EDEDED]/16 bg-[#070707]">
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0D0D0D]">
                <img
                  src={activeItem.image}
                  alt={activeItem.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center transition-transform duration-500"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent"
                />
                <button
                  type="button"
                  onClick={() => setLightboxItem(activeItem)}
                  aria-label={`Inspect ${activeItem.title}`}
                  className="absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-full bg-[#EDEDED] px-4 py-2 text-xs font-semibold text-black transition-transform hover:scale-[1.03] cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Inspect</span>
                </button>
              </div>

              <div className="p-6 sm:p-8">
                <p className="font-mono-tabular text-xs uppercase tracking-[0.14em] text-[#8A8A8A]">
                  {activeItem.subtitle}
                </p>
                <h3 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#EDEDED]">
                  {activeItem.title}
                </h3>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-[#A3A3A3]">
                  {activeItem.summary}
                </p>
                <p className="mt-5 pt-4 border-t border-[#EDEDED]/12 font-mono-tabular text-xs text-[#8A8A8A]">
                  {activeItem.deliverables.join('  ·  ')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Lightbox Modal */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4 sm:p-8"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative w-full max-w-4xl overflow-hidden rounded-2xl border border-[#EDEDED]/20 bg-[#0A0A0A]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              aria-label="Close preview"
              className="absolute top-4 right-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/80 border border-white/25 text-white hover:bg-white hover:text-black transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="aspect-[16/10] w-full bg-black">
              <img
                src={lightboxItem.image}
                alt={lightboxItem.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="p-6 sm:p-8">
              <p className="font-mono-tabular text-xs uppercase tracking-[0.14em] text-[#8A8A8A]">
                {lightboxItem.subtitle}
              </p>
              <h3 className="mt-1.5 font-display text-2xl font-bold text-[#EDEDED]">
                {lightboxItem.title}
              </h3>
              <p className="mt-3 text-sm sm:text-base text-[#B5B5B5] leading-relaxed">
                {lightboxItem.summary}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
