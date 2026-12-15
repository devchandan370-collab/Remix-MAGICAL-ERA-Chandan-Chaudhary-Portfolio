import React, { useState } from 'react';
import { Check, Copy, Instagram, MapPin, Phone } from 'lucide-react';
import {
  ABOUT_INTRODUCTION,
  CORE_FOCUS_AREAS,
  OWNER_PROFILE,
} from '../data/portfolioData';

export const FinalAboutAndContact: React.FC = () => {
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [portraitFailed, setPortraitFailed] = useState(false);

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(OWNER_PROFILE.phoneDisplay);
      setCopiedPhone(true);
      window.setTimeout(() => setCopiedPhone(false), 2000);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
  };

  return (
    <div className="bg-black text-[#EDEDED]">
      {/* Core Disciplines Summary Strip (Return to Obsidian Void) */}
      <section
        aria-label="Core disciplines overview"
        className="border-b border-[#EDEDED]/14 py-16 sm:py-20"
      >
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
          <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
            <div>
              <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#EDEDED]">
                Web
              </p>
              <p className="mt-1.5 text-xs uppercase tracking-[0.14em] text-[#8A8A8A]">
                Responsive websites
              </p>
            </div>
            <div>
              <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#EDEDED]">
                Apps
              </p>
              <p className="mt-1.5 text-xs uppercase tracking-[0.14em] text-[#8A8A8A]">
                Mobile development
              </p>
            </div>
            <div>
              <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#EDEDED]">
                UI/UX
              </p>
              <p className="mt-1.5 text-xs uppercase tracking-[0.14em] text-[#8A8A8A]">
                Visual &amp; digital art
              </p>
            </div>
            <div>
              <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#EDEDED]">
                100%
              </p>
              <p className="mt-1.5 text-xs uppercase tracking-[0.14em] text-[#8A8A8A]">
                Built with care
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Final Section: Personal Statement + ONE Personal Image at the Last of the Website */}
      <section
        id="about"
        aria-label="About Chandan Chaudhary"
        className="scroll-mt-16 border-b border-[#EDEDED]/14 pt-24 pb-20 sm:pt-28 sm:pb-28"
      >
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-stretch">
            {/* Left: Full Personal Statement */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-8">
              <div>
                <p className="font-mono-tabular text-xs tracking-[0.16em] uppercase text-[#8A8A8A]">
                  The Creator · Hyderabad, India
                </p>
                <h2 className="mt-3 font-display text-3xl sm:text-5xl font-bold tracking-[-0.025em] text-[#EDEDED] text-balance">
                  {OWNER_PROFILE.ownerName}
                </h2>
                <p className="mt-6 text-base sm:text-lg leading-relaxed text-[#C7C7C7]">
                  {ABOUT_INTRODUCTION}
                </p>
              </div>

              <div className="border-t border-[#EDEDED]/14 pt-6">
                <p className="font-mono-tabular text-xs uppercase tracking-[0.16em] text-[#8A8A8A]">
                  Focus Areas
                </p>
                <p className="mt-2.5 text-sm text-[#EDEDED] leading-relaxed">
                  {CORE_FOCUS_AREAS.join('  ·  ')}
                </p>
              </div>
            </div>

            {/* Right: The ONLY Personal Portrait Shown at the Last of the Website */}
            <div className="lg:col-span-5 flex flex-col">
              <figure
                data-testid="final-personal-portrait"
                className="relative flex-1 overflow-hidden rounded-2xl border border-[#EDEDED]/18 bg-[#0A0A0A] min-h-[420px]"
              >
                {portraitFailed ? (
                  <div className="flex h-full w-full items-center justify-center p-8 text-center">
                    <p className="font-display text-2xl font-bold text-[#EDEDED]">
                      {OWNER_PROFILE.ownerName}
                    </p>
                  </div>
                ) : (
                  <img
                    src={OWNER_PROFILE.finalPersonalPortrait}
                    alt="Chandan Chaudhary personal portrait"
                    referrerPolicy="no-referrer"
                    onError={() => setPortraitFailed(true)}
                    className="h-full w-full object-cover object-[50%_12%]"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/90 via-black/45 to-transparent"
                />
                <figcaption className="absolute bottom-0 left-0 right-0 p-6 flex items-end justify-between gap-4">
                  <div>
                    <p className="font-display text-lg font-bold text-[#EDEDED]">
                      {OWNER_PROFILE.ownerName}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-xs text-[#A3A3A3]">
                      {OWNER_PROFILE.location}
                    </p>
                  </div>
                  <span className="font-mono-tabular text-xs text-[#8A8A8A]">
                    {OWNER_PROFILE.brandName}
                  </span>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* Final Contact Section ("Let's talk.") */}
      <footer id="contact" aria-label="Contact and footer" className="scroll-mt-16 pt-24 sm:pt-28 pb-12">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
          <div className="max-w-2xl">
            <p className="font-mono-tabular text-xs tracking-[0.16em] uppercase text-[#8A8A8A]">
              Contact
            </p>
            <h2 className="mt-3 font-display text-5xl sm:text-6xl font-bold tracking-[-0.03em] text-[#EDEDED]">
              Let’s talk.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-[#9E9E9E] leading-relaxed">
              Reach out for custom websites, mobile applications, UI/UX design, or learning how to code and build from scratch.
            </p>

            {/* Copyable Phone Block */}
            <div className="mt-8 flex items-center justify-between gap-4 border-t border-b border-[#EDEDED]/14 py-5">
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-[#8A8A8A] shrink-0" />
                <a
                  href={OWNER_PROFILE.phoneHref}
                  className="font-mono-tabular text-lg sm:text-xl font-semibold text-[#EDEDED] hover:underline"
                >
                  {OWNER_PROFILE.phoneDisplay}
                </a>
              </div>
              <button
                type="button"
                onClick={handleCopyPhone}
                aria-label="Copy phone number"
                className="btn-editorial-outline rounded-full px-4 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedPhone ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy phone</span>
                  </>
                )}
              </button>
            </div>

            {/* Location & Instagram Links */}
            <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3">
              <p className="flex items-center gap-2.5 text-sm text-[#A3A3A3]">
                <MapPin className="h-4 w-4 text-[#8A8A8A] shrink-0" />
                <span>{OWNER_PROFILE.location}</span>
              </p>
              <a
                href={OWNER_PROFILE.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 text-sm font-medium text-[#EDEDED] hover:underline"
              >
                <Instagram className="h-4 w-4 text-[#8A8A8A]" />
                <span>Instagram · @ch.607953 ↗</span>
              </a>
            </div>
          </div>

          {/* Minimal Bottom Copyright Strip */}
          <div className="mt-20 pt-8 border-t border-[#EDEDED]/14 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono-tabular text-xs text-[#8A8A8A]">
              {OWNER_PROFILE.footerCopy}
            </p>
            <nav aria-label="Footer links" className="flex items-center gap-6 text-xs text-[#A3A3A3]">
              <a href="#top" className="hover:text-[#EDEDED] transition-colors">
                Back to top
              </a>
              <a
                href={OWNER_PROFILE.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#EDEDED] transition-colors"
              >
                Instagram
              </a>
              <a href={OWNER_PROFILE.phoneHref} className="hover:text-[#EDEDED] transition-colors">
                {OWNER_PROFILE.phoneDisplay}
              </a>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
};
