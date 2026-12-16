import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy, Github, Globe, Instagram, MapPin, Phone } from 'lucide-react';
import {
  ABOUT_INTRODUCTION,
  CORE_FOCUS_AREAS,
  FEATURED_EXTERNAL_WEBSITES,
  OWNER_PROFILE,
} from '../data/portfolioData';
import { safeExternalUrl } from '../utils/portfolioLogic';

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
    <div className="bg-cerulean-rose-dark text-[#EDEDED]">
      {/* Core Disciplines Summary Strip (Return to Obsidian Void with Cerulean & Neon Rose Accents) */}
      <section
        aria-label="Core disciplines overview"
        className="border-b border-[#38BDF8]/18 py-16 sm:py-20"
      >
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
          <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
            <div>
              <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#38BDF8]">
                Web
              </p>
              <p className="mt-1.5 text-xs uppercase tracking-[0.14em] text-[#CBD5EA]">
                Responsive websites
              </p>
            </div>
            <div>
              <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#FF4D94]">
                Apps
              </p>
              <p className="mt-1.5 text-xs uppercase tracking-[0.14em] text-[#CBD5EA]">
                Mobile development
              </p>
            </div>
            <div>
              <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#38BDF8]">
                UI/UX
              </p>
              <p className="mt-1.5 text-xs uppercase tracking-[0.14em] text-[#CBD5EA]">
                Visual &amp; digital art
              </p>
            </div>
            <div>
              <p className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#FF4D94]">
                100%
              </p>
              <p className="mt-1.5 text-xs uppercase tracking-[0.14em] text-[#CBD5EA]">
                Built with care
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Final Section: Personal Statement (Cursive + Alex Brush Heading/Title) + ONE Personal Image */}
      <section
        id="about"
        aria-label="About Chandan Chaudhary"
        className="scroll-mt-16 border-b border-[#FF4D94]/18 pt-24 pb-20 sm:pt-28 sm:pb-28"
      >
        <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-stretch">
            {/* Left: Full Personal Statement */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-8">
              <div>
                <p className="font-alex-brush text-2xl sm:text-3xl tracking-wide text-[#38BDF8]">
                  The Creator · Hyderabad, India
                </p>
                <h2 className="mt-2 font-alex-brush text-5xl sm:text-7xl leading-[1.08] text-cerulean-rose">
                  Chandan Chaudhary
                </h2>
                <p className="mt-6 font-cursive text-xl sm:text-2xl leading-[1.68] text-[#E6F1FE]">
                  {ABOUT_INTRODUCTION}
                </p>
              </div>

              <div className="border-t border-[#38BDF8]/20 pt-6">
                <p className="font-alex-brush text-2xl sm:text-3xl tracking-wide text-[#FF4D94]">
                  Focus Areas
                </p>
                <p className="mt-2 font-cursive text-lg sm:text-xl text-[#CBD5EA] leading-relaxed">
                  {CORE_FOCUS_AREAS.join('  ·  ')}
                </p>
              </div>
            </div>

            {/* Right: The ONLY Personal Portrait Shown at the Last of the Website */}
            <div className="lg:col-span-5 flex flex-col">
              <figure
                data-testid="final-personal-portrait"
                className="relative flex-1 overflow-hidden rounded-2xl border border-[#38BDF8]/30 bg-[#040710] min-h-[420px] shadow-[0_24px_70px_-28px_rgba(255,46,126,0.35)]"
              >
                {portraitFailed ? (
                  <div className="flex h-full w-full items-center justify-center p-8 text-center">
                    <p className="font-alex-brush text-4xl text-cerulean-rose">
                      Chandan Chaudhary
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
                    <p className="font-alex-brush text-3xl text-[#38BDF8]">
                      Chandan Chaudhary
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-xs text-[#FF4D94]">
                      {OWNER_PROFILE.location}
                    </p>
                  </div>
                  <span className="font-mono-tabular text-xs text-[#CBD5EA]">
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
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
            {/* Left Column: Contact & Let's talk */}
            <div className="lg:col-span-6">
              <p className="font-mono-tabular text-xs tracking-[0.16em] uppercase text-[#38BDF8]">
                Contact
              </p>
              <h2 className="mt-3 font-display text-5xl sm:text-6xl font-bold tracking-[-0.03em] text-cerulean-rose">
                Let’s talk.
              </h2>
              <p className="mt-4 max-w-xl text-sm sm:text-base text-[#CBD5EA] leading-relaxed">
                Reach out for custom websites, mobile applications, UI/UX design, or learning how to code and build from scratch.
              </p>

              {/* Copyable Phone Block */}
              <div className="mt-8 flex items-center justify-between gap-4 border-t border-b border-[#38BDF8]/20 py-5">
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-[#38BDF8] shrink-0" />
                  <a
                    href={safeExternalUrl(OWNER_PROFILE.phoneHref)}
                    className="font-mono-tabular text-lg sm:text-xl font-semibold text-[#EDEDED] hover:text-[#FF4D94] transition-colors"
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
                      <Check className="h-3.5 w-3.5 text-[#38BDF8]" />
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
                <p className="flex items-center gap-2.5 text-sm text-[#CBD5EA]">
                  <MapPin className="h-4 w-4 text-[#38BDF8] shrink-0" />
                  <span>{OWNER_PROFILE.location}</span>
                </p>
                <a
                  href={safeExternalUrl(OWNER_PROFILE.instagramUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 text-sm font-medium text-[#FF4D94] hover:text-[#38BDF8] transition-colors"
                >
                  <Instagram className="h-4 w-4" />
                  <span>Instagram · @ch.607953 ↗</span>
                </a>
              </div>
            </div>

            {/* Right Column: Live Website Showcase Links & GitHub */}
            <div className="lg:col-span-6 rounded-2xl border border-[#38BDF8]/25 bg-[#040710]/90 p-6 sm:p-8 shadow-[0_24px_70px_-30px_rgba(56,189,248,0.28)]">
              <div className="flex items-center gap-2 font-mono-tabular text-xs tracking-[0.16em] uppercase text-[#FF4D94]">
                <Globe className="h-3.5 w-3.5 shrink-0" />
                <span>Live Websites &amp; Repositories</span>
              </div>
              <h3 className="mt-3 font-display text-lg sm:text-xl font-semibold tracking-tight text-cerulean-rose text-balance">
                This types of websites we create, you can visit our other websites
              </h3>

              <ul className="mt-6 divide-y divide-[#38BDF8]/15 border-t border-b border-[#38BDF8]/18">
                {FEATURED_EXTERNAL_WEBSITES.map((site) => (
                  <li key={site.id}>
                    <a
                      href={safeExternalUrl(site.href)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center justify-between gap-4 py-4 transition-colors hover:bg-[#38BDF8]/[0.06]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-3">
                          <span className="font-mono-tabular text-xs text-[#38BDF8]">
                            {site.index}
                          </span>
                          <span className="font-display text-sm sm:text-base font-medium text-[#EDEDED] group-hover:text-[#FF4D94] transition-colors">
                            {site.title}
                          </span>
                        </div>
                        <p className="mt-0.5 pl-7 truncate font-mono-tabular text-xs text-[#94A3B8] group-hover:text-[#38BDF8]">
                          {site.displayUrl}
                        </p>
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-[#38BDF8] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#FF4D94]" />
                    </a>
                  </li>
                ))}
              </ul>

              <div className="mt-6">
                <p className="font-mono-tabular text-xs tracking-[0.14em] uppercase text-[#38BDF8]">
                  Or you can visit my GitHub account also
                </p>
                <a
                  href={safeExternalUrl(OWNER_PROFILE.githubUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-editorial-outline mt-3 flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-medium"
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Github className="h-4 w-4 shrink-0 text-[#FF4D94]" />
                    <span className="truncate">github.com/devchandan370-collab · Repositories</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                </a>
              </div>
            </div>
          </div>

          {/* Minimal Bottom Copyright Strip */}
          <div className="mt-20 pt-8 border-t border-[#38BDF8]/18 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-mono-tabular text-xs text-[#94A3B8]">
              {OWNER_PROFILE.footerCopy}
            </p>
            <nav aria-label="Footer links" className="flex flex-wrap items-center gap-6 text-xs text-[#CBD5EA]">
              <a href="#top" className="hover:text-[#38BDF8] transition-colors">
                Back to top
              </a>
              <a
                href={safeExternalUrl(OWNER_PROFILE.instagramUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#FF4D94] transition-colors"
              >
                Instagram
              </a>
              <a
                href={safeExternalUrl(OWNER_PROFILE.githubUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#38BDF8] transition-colors"
              >
                GitHub
              </a>
              <a href={safeExternalUrl(OWNER_PROFILE.phoneHref)} className="hover:text-[#FF4D94] transition-colors">
                {OWNER_PROFILE.phoneDisplay}
              </a>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
};
