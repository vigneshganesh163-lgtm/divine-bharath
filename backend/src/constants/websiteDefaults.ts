export interface WhyChooseCardItem {
  id: string;
  title: string;
  description: string;
  displayOrder: number;
  isVisible: boolean;
}

export interface RunningQuoteItem {
  id: string;
  quoteText: string;
  attribution: string;
  displayOrder: number;
  isActive: boolean;
}

export interface WebsiteVisibilityFlags {
  showHeroSection: boolean;
  showWhyChooseSection: boolean;
  showRunningQuotes: boolean;
  showIntroSection: boolean;
  showAboutSection: boolean;
  showFooterContact: boolean;
  showSocialLinks: boolean;
}

export const DEFAULT_WHY_CHOOSE_HEADING =
  'Everything you need for your spiritual journey, all in one place.';

export const DEFAULT_WHY_CHOOSE_DESCRIPTION =
  "Experience India's sacred traditions with verified experts, transparent guidance, and authentic devotion.";

export const DEFAULT_WHY_CHOOSE_CARDS: WhyChooseCardItem[] = [
  {
    id: 'why-all-in-one',
    title: 'All-in-One Platform',
    description: 'Multiple spiritual services and experiences under one roof.',
    displayOrder: 1,
    isVisible: true
  },
  {
    id: 'why-verified-experts',
    title: 'Verified Experts',
    description: 'Connect with practitioners whose credentials and profiles are reviewed.',
    displayOrder: 2,
    isVisible: true
  },
  {
    id: 'why-traditional-wisdom',
    title: 'Traditional Wisdom',
    description: "Explore India's spiritual knowledge, culture and heritage.",
    displayOrder: 3,
    isVisible: true
  },
  {
    id: 'why-personalised-guidance',
    title: 'Personalised Guidance',
    description: 'Find services and consultations suited to your needs.',
    displayOrder: 4,
    isVisible: true
  },
  {
    id: 'why-holistic-growth',
    title: 'Holistic Growth',
    description: 'Support your spiritual, personal and lifestyle journey.',
    displayOrder: 5,
    isVisible: true
  },
  {
    id: 'why-accessible-everywhere',
    title: 'Accessible Everywhere',
    description: 'Explore knowledge, services and experiences from anywhere.',
    displayOrder: 6,
    isVisible: true
  }
];

export const DEFAULT_RUNNING_QUOTES: RunningQuoteItem[] = [
  {
    id: 'quote-loka-samasta',
    quoteText: 'Loka Samasta Sukhino Bhavantu — May all beings everywhere be happy and free',
    attribution: 'Vedic Peace Invocation',
    displayOrder: 1,
    isActive: true
  },
  {
    id: 'quote-yogah-karmasu',
    quoteText: 'Yogah Karmasu Kaushalam — Excellence in action is Yoga',
    attribution: 'Bhagavad Gita 2.50',
    displayOrder: 2,
    isActive: true
  },
  {
    id: 'quote-asato-ma',
    quoteText: 'Asato Ma Sadgamaya, Tamaso Ma Jyotirgamaya — Lead us from darkness to light',
    attribution: 'Brihadaranyaka Upanishad',
    displayOrder: 3,
    isActive: true
  },
  {
    id: 'quote-anbe-sivam',
    quoteText: 'Anbe Sivam — Love and compassion are the highest expression of the Divine',
    attribution: 'Tirumular (Tirumandiram)',
    displayOrder: 4,
    isActive: true
  },
  {
    id: 'quote-satyameva-jayate',
    quoteText: 'Satyameva Jayate — Truth alone triumphs',
    attribution: 'Mundaka Upanishad',
    displayOrder: 5,
    isActive: true
  }
];

export const DEFAULT_WEBSITE_VISIBILITY: WebsiteVisibilityFlags = {
  showHeroSection: true,
  showWhyChooseSection: true,
  showRunningQuotes: true,
  showIntroSection: true,
  showAboutSection: true,
  showFooterContact: true,
  showSocialLinks: true
};

export const DEFAULT_HERO_CONTENT = {
  tagline: 'सनातन धर्म • SANATANA · WELLNESS · HERITAGE',
  heroTitle: 'Divine Bharat — A Complete Sanatana Spiritual Platform',
  heroSubtitle: 'Wisdom · Wellness · Devotion',
  heroDescription:
    "Discover India's living spiritual heritage in one serene, trustworthy ecosystem. Explore our 11 official services — beginning with Release 1 Active consultations for Astrology and Yoga & Wellness, alongside open devotee enquiries for temple pilgrimages, Siddha & Ayurveda, healing, mantras, academy learning, media, and rituals.",
  heroImageUrl:
    'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=900&q=85'
} as const;

export function normalizeVisibility(raw: unknown): WebsiteVisibilityFlags {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    showHeroSection: typeof obj.showHeroSection === 'boolean' ? obj.showHeroSection : true,
    showWhyChooseSection:
      typeof obj.showWhyChooseSection === 'boolean' ? obj.showWhyChooseSection : true,
    showRunningQuotes:
      typeof obj.showRunningQuotes === 'boolean' ? obj.showRunningQuotes : true,
    showIntroSection: typeof obj.showIntroSection === 'boolean' ? obj.showIntroSection : true,
    showAboutSection: typeof obj.showAboutSection === 'boolean' ? obj.showAboutSection : true,
    showFooterContact: typeof obj.showFooterContact === 'boolean' ? obj.showFooterContact : true,
    showSocialLinks: typeof obj.showSocialLinks === 'boolean' ? obj.showSocialLinks : true
  };
}

export function normalizeWhyChooseCards(raw: unknown): WhyChooseCardItem[] {
  if (!Array.isArray(raw)) return [];
  const items: WhyChooseCardItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i];
    if (typeof entry !== 'object' || entry === null) continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `why-card-${i + 1}`;
    const title = typeof obj.title === 'string' ? obj.title.trim() : '';
    const description = typeof obj.description === 'string' ? obj.description.trim() : '';
    if (!title || !description) continue;
    const displayOrder =
      typeof obj.displayOrder === 'number' && Number.isFinite(obj.displayOrder)
        ? Math.max(1, Math.trunc(obj.displayOrder))
        : i + 1;
    const isVisible = typeof obj.isVisible === 'boolean' ? obj.isVisible : true;
    items.push({ id, title, description, displayOrder, isVisible });
  }
  return items.sort((a, b) => a.displayOrder - b.displayOrder);
}

export function normalizeRunningQuotes(raw: unknown): RunningQuoteItem[] {
  if (!Array.isArray(raw)) return [];
  const items: RunningQuoteItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i];
    if (typeof entry !== 'object' || entry === null) continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `quote-${i + 1}`;
    const quoteText = typeof obj.quoteText === 'string' ? obj.quoteText.trim() : '';
    if (!quoteText) continue;
    const attribution = typeof obj.attribution === 'string' ? obj.attribution.trim() : '';
    const displayOrder =
      typeof obj.displayOrder === 'number' && Number.isFinite(obj.displayOrder)
        ? Math.max(1, Math.trunc(obj.displayOrder))
        : i + 1;
    const isActive = typeof obj.isActive === 'boolean' ? obj.isActive : true;
    items.push({ id, quoteText, attribution, displayOrder, isActive });
  }
  return items.sort((a, b) => a.displayOrder - b.displayOrder);
}

/**
 * Validates hero/public image URLs safely:
 * - Allows ONLY allowlisted public /assets/... relative paths (no traversal, no dotfiles, no query injection)
 * - Or valid https:// URLs on non-localhost public hosts
 * - Rejects javascript:, data:, file:, http://, local filesystem paths, and protocol-relative // URLs.
 */
export function isSafePublicImageUrl(val: string): boolean {
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (/[\u0000-\u001F\u007F\\]/.test(trimmed)) return false;

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('..') || trimmed.includes('/.')) {
      return false;
    }
    return /^\/assets\/[a-zA-Z0-9._/-]+$/.test(trimmed);
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function sanitizePlainText(val: string): string {
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}
