export interface SlideItem {
  id: string;
  src: string;
  alt: string;
  kicker: string;
  title: string;
  caption: string;
}

export type ArchitectureCategory = 'all' | 'ai-saas' | '3d-creative' | 'brand-fintech';

export interface ArchitectureShowcaseItem {
  id: string;
  category: Exclude<ArchitectureCategory, 'all'>;
  name: string;
  styleLabel: string;
  image: string;
  summary: string;
  motionPattern: string;
  deliverables: string[];
}

export type GalleryCategory = 'all' | 'code-computer' | 'app-build' | 'ai-robotics';

export interface GalleryItem {
  id: string;
  category: Exclude<GalleryCategory, 'all'>;
  title: string;
  subtitle: string;
  src: string;
  aspect: 'portrait' | 'landscape' | 'square';
}

export interface ProjectSlotItem {
  id: string;
  title: string;
  category: string;
  status: string;
  summary: string;
  techStack: string[];
  link?: string;
}

export const OWNER_PROFILE = {
  brandName: 'MAGICAL ERA',
  welcomeHeadline: 'WELCOME TO THE MAGICAL ERA',
  ownerName: 'CHANDAN CHAUDHARY',
  roleTitle: 'Web Developer · Coder · App Developer · Designer',
  location: 'INDIA',
  phoneDisplay: '9398311749',
  phoneHref: 'tel:+919398311749',
  instagramUrl: 'https://www.instagram.com/ch.607953?avpt=MWR6cnRtMHVibjkzeg==',
  githubUrl: 'https://github.com/devchandan370-collab?tab=repositories',
  heroHeadline: 'YOU IMAGINE IT WE BUILD IT',
  heroSupporting: 'Turning your creative ideas into beautiful digital experiences.',
  // Only ONE personal image shown at the very end of the website
  finalPersonalPortrait: '/assets/aistudio/CHANDAN_AI_IMAGE_2_1508ca69.jpeg',
  footerCopy: '© 2026 MAGICAL ERA · CHANDAN CHAUDHARY. ALL RIGHTS RESERVED.',
};

export interface ExternalWebsiteLink {
  id: string;
  index: string;
  title: string;
  displayUrl: string;
  href: string;
}

export const FEATURED_EXTERNAL_WEBSITES: ExternalWebsiteLink[] = [
  {
    id: 'site-magical-era',
    index: '01',
    title: 'Magical Era Company',
    displayUrl: 'magical-era-company.ai.studio',
    href: 'https://magical-era-company.ai.studio',
  },
  {
    id: 'site-kori',
    index: '02',
    title: 'Kori Six Flavour Universes',
    displayUrl: 'kori-six-flavour-universes.ai.studio',
    href: 'https://kori-six-flavour-universes.ai.studio',
  },
  {
    id: 'site-ai-studio',
    index: '03',
    title: 'AI Studio Interactive Build',
    displayUrl: 'ai.studio/apps/ac72b636-ca06-491c-9b4d-33e07a5cbc45',
    href: 'https://ai.studio/apps/ac72b636-ca06-491c-9b4d-33e07a5cbc45',
  },
];

export const ABOUT_INTRODUCTION =
  "I’m Chandan Chaudhary, a web and app developer and designer based in Hyderabad, India. I enjoy turning ideas into thoughtful digital experiences—bringing design and technology together to create websites and apps that look polished, work smoothly, and feel easy to use. My skills span web design and development, and I also enjoy exploring the creative side of the process through digital art and visual design. From shaping a website’s layout and choosing the right details to building the experience behind the screen, I care about making each project clear, useful, and memorable. I’m always learning, experimenting with new ideas, and finding better ways to solve problems through design and code. My goal is to help people and businesses express who they are online with confidence, through digital work that feels personal, purposeful, and built with care.";

export const VISION_STATEMENTS = [
  'Where creativity meets code.',
  'Designing ideas into the digital world.',
  'Creative thinking, carefully built.',
  'Websites and apps made to feel effortless.',
  'Turning your ideas into engaging experiences.',
  'Design with intention. Development with care.',
];

export const INSPIRING_QUOTES = [
  'Great design makes the complex feel simple.',
  'Every line of code can bring an idea closer to reality.',
  'Build with purpose. Design with feeling.',
];

export const LEARNING_JOURNEY = {
  headline: 'Turn Your Ideas Into Reality With Us!',
  lead:
    'Have you ever dreamed of creating your own website, building amazing mobile applications, or designing something unique? Now is the time to turn those dreams into reality! We are here to help you explore the exciting world of technology and programming. Learn how to code, build professional websites, develop mobile applications, and create stunning designs from scratch.',
  closingHeadline: 'Your Ideas. Your Creativity. Your Future.',
  closingTagline: "Don't Just Imagine It. Learn It. Build It. Launch It.",
  closingNote:
    'Whether you are a beginner or someone passionate about technology, we are here to guide you step by step and help you develop valuable digital skills. Contact us today to learn more and begin your journey into the world of coding, web development, app creation, and digital designing!',
  tracks: [
    {
      index: '01',
      title: 'Web Development',
      description: 'Learn how to create modern, responsive websites.',
    },
    {
      index: '02',
      title: 'App Development',
      description: 'Discover how to build powerful mobile applications.',
    },
    {
      index: '03',
      title: 'Coding & Programming',
      description: 'Understand HTML, CSS, JavaScript, and more.',
    },
    {
      index: '04',
      title: 'UI/UX Designing',
      description: 'Create beautiful and user-friendly designs.',
    },
    {
      index: '05',
      title: 'Creative Projects',
      description: 'Turn your ideas into real-world digital projects.',
    },
  ],
};

// 5 Futuristic AI Slideshow Images (Code Build, Computer, Robot & App Architecture)
export const SLIDESHOW_IMAGES: SlideItem[] = [
  {
    id: 'slide-1',
    src: '/src/assets/images/futuristic_code_build_1797255691557.jpg',
    alt: 'Futuristic software engineering studio with holographic code architecture',
    kicker: 'Chapter 01 / Code Build',
    title: 'Holographic Code Architecture',
    caption: 'Crafting purposeful digital systems with modular software engineering and visual clarity.',
  },
  {
    id: 'slide-2',
    src: '/src/assets/images/futuristic_ai_robot_1797255693153.jpg',
    alt: 'Futuristic carbon and brushed gold AI robot analyzing code monitors',
    kicker: 'Chapter 02 / AI & Robotics',
    title: 'Autonomous Intelligence Systems',
    caption: 'Blending responsive interfaces with intelligent automation and futuristic engineering.',
  },
  {
    id: 'slide-3',
    src: '/src/assets/images/futuristic_computer_desk_1797255694020.jpg',
    alt: 'Dark luxury curved ultrawide and vertical coding computer workstation',
    kicker: 'Chapter 03 / Computer Craft',
    title: 'Precision Developer Workstation',
    caption: 'Clean HTML5, CSS3, JavaScript, TypeScript, and Three.js built for speed and polish.',
  },
  {
    id: 'slide-4',
    src: '/src/assets/images/mobile_app_builder_ai_1797255692994.jpg',
    alt: 'Isometric dark-mode mobile app interfaces and UI wireframes in golden lighting',
    kicker: 'Chapter 04 / App Engineering',
    title: 'Mobile & Cross-Platform Apps',
    caption: 'Designing fluid mobile experiences where every screen feels effortless and intuitive.',
  },
  {
    id: 'slide-5',
    src: '/src/assets/images/ai_cyber_terminal_1797255694062.jpg',
    alt: 'Futuristic golden circuit processor core inside dark smoked glass',
    kicker: 'Chapter 05 / Core Systems',
    title: 'Engineered From First Principles',
    caption: 'Every layer crafted with intention—from visual hierarchy to interactive 3D performance.',
  },
];

// Reference Website Archetypes ("We can build this type of website for you")
export const ARCHITECTURE_SHOWCASES: ArchitectureShowcaseItem[] = [
  {
    id: 'arch-kernel',
    category: 'ai-saas',
    name: 'Futuristic AI & Intelligence Platforms',
    styleLabel: 'Dark Editorial Grid · Crimson & Gold Telemetry',
    image: '/assets/aistudio/AI_Technology_WordPress_Website___Futuristic_Dark_Landing_Page_Design_45b46d5f.jfif',
    summary:
      'High-contrast obsidian landing experiences with modular bento telemetry grids, precision hairline crosshairs, and kinetic scroll transitions.',
    motionPattern: 'Staggered line-mask text reveals, glowing light-arc sweeps, and responsive grid cards.',
    deliverables: ['Responsive Web App', 'Kinetic Typography', 'Modular Grid Architecture'],
  },
  {
    id: 'arch-lunettra',
    category: 'brand-fintech',
    name: 'Interactive 3D Fintech & Product Showcases',
    styleLabel: 'Floating Glass Layers · Spatial Depth',
    image: '/assets/aistudio/Fintech___Smart_Finance_Visual_Concept_Presentation_Design_f959726a.jfif',
    summary:
      'Product-first digital presentations featuring floating 3D metallic cards, crisp crosshair framing, and subtle depth parallax.',
    motionPattern: 'Continuous 3D layer levitation, pointer-linked tilt, and calm numeric callout transitions.',
    deliverables: ['Three.js 3D Stage', 'Product Storytelling', 'Interactive Callouts'],
  },
  {
    id: 'arch-quantix',
    category: 'ai-saas',
    name: 'AI Automation & SaaS Dashboards',
    styleLabel: 'Horizon Glow · Structured Bento Systems',
    image: '/assets/aistudio/Quantix___AI_Automation___SaaS_Webflow_Template_4c0cc49e.jfif',
    summary:
      'Clean SaaS marketing pages paired with structured analytics dashboards, illuminated arc headers, and interactive feature cards.',
    motionPattern: 'Smooth horizon beam glow, interactive tab transitions, and card elevation choreography.',
    deliverables: ['SaaS Interface', 'Dashboard Views', 'Feature Bento Grid'],
  },
  {
    id: 'arch-neomathic',
    category: '3d-creative',
    name: '3D Creative Studio & Agency Websites',
    styleLabel: 'Sculptural 3D Objects · Editorial Contrast',
    image: '/assets/aistudio/1026961521308627972_0f3bdc5c.jfif',
    summary:
      'Immersive agency websites pairing bold left-aligned headlines with floating 3D geometry sculptures on the right.',
    motionPattern: 'Smooth orbital 3D rotation, scroll-driven depth shift, and interactive service cards.',
    deliverables: ['3D Hero Sculpture', 'Service Architecture', 'Portfolio Showcase'],
  },
  {
    id: 'arch-bodrin',
    category: 'brand-fintech',
    name: 'Warm Luxury Brand & Storytelling Sites',
    styleLabel: 'Espresso Brown Canvas · 360° Product Focus',
    image: '/assets/aistudio/____________________________065a714e.jfif',
    summary:
      'Rich espresso-brown editorial storytelling layouts wrapping numbered brand pillars around a central focal showcase.',
    motionPattern: 'Floating ambient elements, smooth chapter parallax, and tactile card hover depth.',
    deliverables: ['Brand Identity UI', 'Storytelling Flow', 'Custom Visual Framing'],
  },
  {
    id: 'arch-mobile-suite',
    category: '3d-creative',
    name: 'Mobile App Launch & UI Showcase Sites',
    styleLabel: 'Dark Mode UI · Product Showcase',
    image: '/src/assets/images/mobile_app_builder_ai_1797255692994.jpg',
    summary:
      'Dedicated product launch sites built to highlight mobile applications, interactive flows, and dark-mode visual craftsmanship.',
    motionPattern: 'Layered screen reveals, smooth scroll depth, and clear interactive previews.',
    deliverables: ['App Launch Web UI', 'Interactive Flows', 'Responsive Mobile Ready'],
  },
];

// AI Computer, Coding, App Build & Robotics Archive (No personal photos)
export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-code-1',
    category: 'code-computer',
    title: 'Futuristic Code Architecture',
    subtitle: 'Holographic Software Build · Engineering Studio',
    src: '/src/assets/images/futuristic_code_build_1797255691557.jpg',
    aspect: 'landscape',
  },
  {
    id: 'gal-comp-1',
    category: 'code-computer',
    title: 'Ultrawide Coding Command Rig',
    subtitle: 'Dual-Display Workstation · Espresso & Gold',
    src: '/src/assets/images/futuristic_computer_desk_1797255694020.jpg',
    aspect: 'landscape',
  },
  {
    id: 'gal-app-1',
    category: 'app-build',
    title: 'Mobile App UI Architecture',
    subtitle: 'Dark-Mode App Screens & Interactive Wireframes',
    src: '/src/assets/images/mobile_app_builder_ai_1797255692994.jpg',
    aspect: 'square',
  },
  {
    id: 'gal-ai-1',
    category: 'ai-robotics',
    title: 'Autonomous AI Robotics Lab',
    subtitle: 'Carbon & Brushed Gold Humanoid Code Analysis',
    src: '/src/assets/images/futuristic_ai_robot_1797255693153.jpg',
    aspect: 'landscape',
  },
  {
    id: 'gal-ai-2',
    category: 'ai-robotics',
    title: 'Neural Core Interface',
    subtitle: 'AI Systems & Futuristic Telemetry HUD',
    src: '/assets/aistudio/AI_IMAGE_d6664cba.png',
    aspect: 'square',
  },
  {
    id: 'gal-app-2',
    category: 'app-build',
    title: 'Core Hardware & Circuit Matrix',
    subtitle: 'Precision Silicon Pathways & System Build',
    src: '/src/assets/images/ai_cyber_terminal_1797255694062.jpg',
    aspect: 'square',
  },
  {
    id: 'gal-comp-2',
    category: 'code-computer',
    title: 'Multi-Display Engineering Rig',
    subtitle: 'Vertical Code Review & Mechanical Tactility',
    src: '/assets/aistudio/COMPUTER_CODING_LAPTOP_PIC_8a4f5735.jpg',
    aspect: 'landscape',
  },
];

// Replaceable initial slots (no invented credentials or fake client claims)
export const INITIAL_CUSTOM_PROJECTS: ProjectSlotItem[] = [
  {
    id: 'slot-web-craft',
    title: 'Personal Portfolio & Brand Architecture',
    category: 'Web Development',
    status: 'Customizable Slot',
    summary:
      'Replace this slot with your flagship live website project, client story, or deployed web application URL.',
    techStack: ['HTML5', 'CSS3', 'JavaScript', 'Three.js'],
  },
  {
    id: 'slot-app-craft',
    title: 'Mobile & Cross-Platform App Concept',
    category: 'App Development',
    status: 'Customizable Slot',
    summary:
      'Add your mobile app builds, UI/UX prototypes, or interactive Android/iOS project demos here.',
    techStack: ['App UI/UX', 'Interactive Flows', 'Responsive Design'],
  },
];

export const CORE_FOCUS_AREAS = [
  'Web Development',
  'App Development',
  'UI/UX Visual Design',
  'Interactive 3D Web',
  'Frontend Coding',
  'Creative Digital Art',
];
