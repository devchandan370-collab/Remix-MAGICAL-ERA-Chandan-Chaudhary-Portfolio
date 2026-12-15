import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { OWNER_PROFILE } from '../data/portfolioData';

const NAV_LINKS = [
  { label: 'Services', href: '#services' },
  { label: 'Work', href: '#work' },
  { label: 'Coming Soon', href: '#vision' },
  { label: 'Contact', href: '#contact' },
];

interface MagneticNavLinkProps {
  label: string;
  href: string;
  isHovered: boolean;
  onHoverStart: () => void;
  onHoverEnd: () => void;
}

const MagneticNavLink: React.FC<MagneticNavLinkProps> = ({
  label,
  href,
  isHovered,
  onHoverStart,
  onHoverEnd,
}) => {
  const [pull, setPull] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - (rect.left + rect.width / 2)) * 0.24;
    const relY = (e.clientY - (rect.top + rect.height / 2)) * 0.28;
    setPull({ x: relX, y: relY });
  };

  const handleMouseLeave = () => {
    setPull({ x: 0, y: 0 });
    onHoverEnd();
  };

  return (
    <motion.a
      href={href}
      onMouseEnter={onHoverStart}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onFocus={onHoverStart}
      onBlur={onHoverEnd}
      animate={{ x: pull.x, y: isHovered ? pull.y - 2 : 0 }}
      whileHover={{ scale: 1.1, y: -2 }}
      transition={{ type: 'spring', stiffness: 420, damping: 22 }}
      className="relative inline-flex items-center justify-center px-3.5 py-2 text-xs font-medium tracking-[0.14em] uppercase text-white/85 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white rounded-full"
    >
      <AnimatePresence>
        {isHovered && (
          <motion.span
            layoutId="navbar-magnetic-circle"
            aria-hidden="true"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 460, damping: 26 }}
            className="pointer-events-none absolute -inset-x-1 -inset-y-0.5 rounded-full border border-white/90"
          />
        )}
      </AnimatePresence>
      <span className="relative z-10">{label}</span>
    </motion.a>
  );
};

export const Navbar: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-black text-white">
      <div className="mx-auto grid max-w-[1360px] grid-cols-[1fr_auto] md:grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 py-3.5 sm:px-8">
        {/* Left: Brand Wordmark */}
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 justify-self-start font-display text-sm sm:text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-sm"
        >
          <span
            aria-hidden="true"
            className="inline-block h-3 w-3 rounded-full border border-white/80"
          />
          <span>{OWNER_PROFILE.brandName}</span>
        </a>

        {/* Center: Centered Links with Magnetic Circular Outline */}
        <nav
          aria-label="Primary navigation"
          onMouseLeave={() => setHoveredHref(null)}
          className="hidden md:flex items-center justify-center gap-6"
        >
          {NAV_LINKS.map((item) => (
            <MagneticNavLink
              key={item.href}
              label={item.label}
              href={item.href}
              isHovered={hoveredHref === item.href}
              onHoverStart={() => setHoveredHref(item.href)}
              onHoverEnd={() =>
                setHoveredHref((prev) => (prev === item.href ? null : prev))
              }
            />
          ))}
        </nav>

        {/* Right: Mobile Toggle (keeps centered nav balanced on desktop) */}
        <div className="flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-white"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-white/15 bg-black px-5 py-4 space-y-2 text-white"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block py-2 text-xs font-medium tracking-[0.14em] uppercase text-white/90 hover:text-white"
            >
              {item.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
};
