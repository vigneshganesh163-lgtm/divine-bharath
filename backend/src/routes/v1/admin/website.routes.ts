import crypto from 'crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import { requireAdminAuth } from '../../../middleware/adminAuth.middleware';
import { requirePermission } from '../../../middleware/permission.middleware';
import { validateBody } from '../../../middleware/validate.middleware';
import { writeActivityLog } from '../../../services/activityLog.service';
import {
  DEFAULT_HERO_CONTENT,
  DEFAULT_RUNNING_QUOTES,
  DEFAULT_WEBSITE_VISIBILITY,
  DEFAULT_WHY_CHOOSE_CARDS,
  DEFAULT_WHY_CHOOSE_DESCRIPTION,
  DEFAULT_WHY_CHOOSE_HEADING,
  isSafePublicImageUrl,
  normalizeRunningQuotes,
  normalizeVisibility,
  normalizeWhyChooseCards,
  sanitizePlainText
} from '../../../constants/websiteDefaults';

const adminWebsiteRouter = Router();

const WEBSITE_CONTENT_KEY = 'default_home';

function isSafeHttpsUrl(val: string): boolean {
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const cleanString = (min: number, max: number, minMsg?: string) =>
  z
    .string()
    .transform((v) => sanitizePlainText(v))
    .refine((v) => v.length >= min, minMsg ?? `Must be at least ${min} characters`)
    .refine((v) => v.length <= max, `Must be at most ${max} characters`);

const optionalCleanString = (max: number) =>
  z
    .string()
    .transform((v) => sanitizePlainText(v))
    .refine((v) => v.length <= max, `Must be at most ${max} characters`);

const optionalHttpsUrl = z
  .string()
  .transform((v) => sanitizePlainText(v))
  .refine((v) => v.length <= 400, 'URL must be at most 400 characters')
  .refine((v) => v === '' || isSafeHttpsUrl(v), 'Social URL must start with https://');

const whyChooseCardInputSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid card identifier')
      .optional(),
    title: cleanString(2, 120, 'Card title must be at least 2 characters'),
    description: cleanString(5, 400, 'Card description must be at least 5 characters'),
    displayOrder: z.number().int().min(1).max(100),
    isVisible: z.boolean()
  })
  .strict();

const whyChooseCardPatchSchema = z
  .object({
    title: cleanString(2, 120, 'Card title must be at least 2 characters').optional(),
    description: cleanString(5, 400, 'Card description must be at least 5 characters').optional(),
    displayOrder: z.number().int().min(1).max(100).optional(),
    isVisible: z.boolean().optional()
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'At least one field must be provided' });

const runningQuoteInputSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid quote identifier')
      .optional(),
    quoteText: cleanString(3, 300, 'Quote text must be at least 3 characters'),
    attribution: optionalCleanString(140).default(''),
    displayOrder: z.number().int().min(1).max(100),
    isActive: z.boolean()
  })
  .strict();

const runningQuotePatchSchema = z
  .object({
    quoteText: cleanString(3, 300, 'Quote text must be at least 3 characters').optional(),
    attribution: optionalCleanString(140).optional(),
    displayOrder: z.number().int().min(1).max(100).optional(),
    isActive: z.boolean().optional()
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'At least one field must be provided' });

const updateWebsiteContentSchema = z
  .object({
    heroTitle: cleanString(2, 200, 'Hero title is required').optional(),
    heroSubtitle: optionalCleanString(300).optional(),
    heroDescription: cleanString(5, 1000, 'Hero description is required').optional(),
    heroImageUrl: z
      .string()
      .transform((v) => sanitizePlainText(v))
      .refine((v) => v.length <= 500, 'Hero image URL must be at most 500 characters')
      .refine(
        (v) => v === '' || isSafePublicImageUrl(v),
        'Hero image must be an approved /assets/... path or a public https:// URL'
      )
      .nullable()
      .optional(),
    tagline: cleanString(2, 200, 'Tagline is required').optional(),
    whyChooseHeading: cleanString(2, 250, 'Why Choose Us heading is required').optional(),
    whyChooseDescription: optionalCleanString(1000).optional(),
    whyChooseCards: z.array(whyChooseCardInputSchema).max(20).optional(),
    runningQuotes: z.array(runningQuoteInputSchema).max(30).optional(),
    introHeading: cleanString(2, 200).optional(),
    introContent: cleanString(5, 4000).optional(),
    aboutHeading: cleanString(2, 200).optional(),
    aboutContent: cleanString(5, 5000).optional(),
    footerSummary: cleanString(5, 1000).optional(),
    footerCopyright: cleanString(5, 250).optional(),
    publicPhone: cleanString(4, 60).optional(),
    publicEmail: z
      .string()
      .trim()
      .email('Valid public contact email is required')
      .max(255)
      .optional(),
    publicLocation: cleanString(2, 200).optional(),
    socialLinks: z
      .object({
        instagram: optionalHttpsUrl.default(''),
        youtube: optionalHttpsUrl.default(''),
        facebook: optionalHttpsUrl.default(''),
        whatsapp: optionalHttpsUrl.default('')
      })
      .strict()
      .optional(),
    visibility: z
      .object({
        showHeroSection: z.boolean().optional(),
        showWhyChooseSection: z.boolean().optional(),
        showRunningQuotes: z.boolean().optional(),
        showIntroSection: z.boolean().optional(),
        showAboutSection: z.boolean().optional(),
        showFooterContact: z.boolean().optional(),
        showSocialLinks: z.boolean().optional()
      })
      .strict()
      .optional()
  })
  .strict();

const publishToggleSchema = z
  .object({
    isPublished: z.boolean()
  })
  .strict();

const PUBLIC_SYNC_STATUS = {
  apiEndpoint: '/api/v1/public/website-content',
  staticHtmlBindingStatus: 'CONNECTED',
  notice:
    'Published changes are persisted in PostgreSQL, served via GET /api/v1/public/website-content, and hydrated dynamically on the public homepage (Hero, Why Choose Us, and Running Quotes) on refresh without redeployment.'
} as const;

async function ensureWebsiteContentRow() {
  const prisma = getPrismaClient();
  if (!prisma) {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured');
  }

  return prisma.websiteContent.upsert({
    where: { key: WEBSITE_CONTENT_KEY },
    update: {},
    create: {
      key: WEBSITE_CONTENT_KEY,
      heroTitle: DEFAULT_HERO_CONTENT.heroTitle,
      heroSubtitle: DEFAULT_HERO_CONTENT.heroSubtitle,
      heroDescription: DEFAULT_HERO_CONTENT.heroDescription,
      heroImageUrl: DEFAULT_HERO_CONTENT.heroImageUrl,
      tagline: DEFAULT_HERO_CONTENT.tagline,
      whyChooseHeading: DEFAULT_WHY_CHOOSE_HEADING,
      whyChooseDescription: DEFAULT_WHY_CHOOSE_DESCRIPTION,
      whyChooseCardsJson: DEFAULT_WHY_CHOOSE_CARDS as unknown as Prisma.InputJsonValue,
      runningQuotesJson: DEFAULT_RUNNING_QUOTES as unknown as Prisma.InputJsonValue,
      introHeading: 'Explore Our Official Divine Bharat Services',
      introContent:
        'Astrology and Yoga & Wellness feature dedicated guided intake workflows in Release 1, while all 11 official services remain independently visible and open for devotee enquiries.',
      aboutHeading: 'About Divine Bharat',
      aboutContent:
        'Divine Bharat connects devotees across Bharat with verified Vedic scholars, Yoga & Wellness guides, hereditary temple priests, and living Sanatana traditions with strict respect for personal privacy.',
      footerSummary:
        'A unified Sanatana Dharma digital ecosystem connecting Bharat through authentic Vedic Jothidam, Yoga & Wellness, sanctified temple rituals, sacred pilgrimages, and living heritage.',
      footerCopyright:
        '© 2026 DIVINE BHARAT • SANVAYA Spiritual Ecosystem. Preserving Sanatana Heritage Across Bharat.',
      publicPhone: '1800-SANVAYA (Toll Free)',
      publicEmail: 'namaste@divinebharat.in',
      publicLocation: 'Rooted in Tamil Nadu • Serving All Bharat',
      socialLinksJson: {
        instagram: '',
        youtube: '',
        facebook: '',
        whatsapp: ''
      },
      visibilityJson: DEFAULT_WEBSITE_VISIBILITY as unknown as Prisma.InputJsonValue,
      isPublished: true,
      publishedAt: new Date()
    },
    include: {
      updatedBy: { select: { id: true, fullName: true, email: true } }
    }
  });
}

function formatWebsiteContent(row: Awaited<ReturnType<typeof ensureWebsiteContentRow>>) {
  return {
    id: row.id,
    key: row.key,
    heroTitle: row.heroTitle,
    heroSubtitle: row.heroSubtitle,
    heroDescription: row.heroDescription,
    heroImageUrl: row.heroImageUrl,
    tagline: row.tagline,
    whyChooseHeading: row.whyChooseHeading,
    whyChooseDescription: row.whyChooseDescription,
    whyChooseCards: normalizeWhyChooseCards(row.whyChooseCardsJson),
    runningQuotes: normalizeRunningQuotes(row.runningQuotesJson),
    introHeading: row.introHeading,
    introContent: row.introContent,
    aboutHeading: row.aboutHeading,
    aboutContent: row.aboutContent,
    footerSummary: row.footerSummary,
    footerCopyright: row.footerCopyright,
    publicPhone: row.publicPhone,
    publicEmail: row.publicEmail,
    publicLocation: row.publicLocation,
    socialLinks: row.socialLinksJson,
    visibility: normalizeVisibility(row.visibilityJson),
    isPublished: row.isPublished,
    publishedAt: row.publishedAt,
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt,
    publicSync: PUBLIC_SYNC_STATUS
  };
}

adminWebsiteRouter.get(
  '/',
  requireAdminAuth,
  requirePermission('website_management:view'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const row = await ensureWebsiteContentRow();
      res.status(200).json({ data: formatWebsiteContent(row) });
    } catch (err) {
      next(err);
    }
  }
);

adminWebsiteRouter.patch(
  '/',
  requireAdminAuth,
  requirePermission('website_management:edit'),
  validateBody(updateWebsiteContentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const existing = await ensureWebsiteContentRow();
      const body = req.body as z.infer<typeof updateWebsiteContentSchema>;

      const mergedVisibility = body.visibility
        ? { ...normalizeVisibility(existing.visibilityJson), ...body.visibility }
        : undefined;

      const normalizedCards = body.whyChooseCards
        ? body.whyChooseCards
            .map((card, index) => ({
              id: card.id ?? `why-${crypto.randomUUID().slice(0, 8)}`,
              title: card.title,
              description: card.description,
              displayOrder: card.displayOrder ?? index + 1,
              isVisible: card.isVisible
            }))
            .sort((a, b) => a.displayOrder - b.displayOrder)
        : undefined;

      const normalizedQuotes = body.runningQuotes
        ? body.runningQuotes
            .map((quote, index) => ({
              id: quote.id ?? `quote-${crypto.randomUUID().slice(0, 8)}`,
              quoteText: quote.quoteText,
              attribution: quote.attribution ?? '',
              displayOrder: quote.displayOrder ?? index + 1,
              isActive: quote.isActive
            }))
            .sort((a, b) => a.displayOrder - b.displayOrder)
        : undefined;

      const updated = await prisma.websiteContent.update({
        where: { id: existing.id },
        data: {
          ...(body.heroTitle !== undefined ? { heroTitle: body.heroTitle } : {}),
          ...(body.heroSubtitle !== undefined ? { heroSubtitle: body.heroSubtitle } : {}),
          ...(body.heroDescription !== undefined ? { heroDescription: body.heroDescription } : {}),
          ...(body.heroImageUrl !== undefined
            ? { heroImageUrl: body.heroImageUrl === '' ? null : body.heroImageUrl }
            : {}),
          ...(body.tagline !== undefined ? { tagline: body.tagline } : {}),
          ...(body.whyChooseHeading !== undefined
            ? { whyChooseHeading: body.whyChooseHeading }
            : {}),
          ...(body.whyChooseDescription !== undefined
            ? { whyChooseDescription: body.whyChooseDescription }
            : {}),
          ...(normalizedCards !== undefined
            ? { whyChooseCardsJson: normalizedCards as unknown as Prisma.InputJsonValue }
            : {}),
          ...(normalizedQuotes !== undefined
            ? { runningQuotesJson: normalizedQuotes as unknown as Prisma.InputJsonValue }
            : {}),
          ...(body.introHeading !== undefined ? { introHeading: body.introHeading } : {}),
          ...(body.introContent !== undefined ? { introContent: body.introContent } : {}),
          ...(body.aboutHeading !== undefined ? { aboutHeading: body.aboutHeading } : {}),
          ...(body.aboutContent !== undefined ? { aboutContent: body.aboutContent } : {}),
          ...(body.footerSummary !== undefined ? { footerSummary: body.footerSummary } : {}),
          ...(body.footerCopyright !== undefined ? { footerCopyright: body.footerCopyright } : {}),
          ...(body.publicPhone !== undefined ? { publicPhone: body.publicPhone } : {}),
          ...(body.publicEmail !== undefined ? { publicEmail: body.publicEmail } : {}),
          ...(body.publicLocation !== undefined ? { publicLocation: body.publicLocation } : {}),
          ...(body.socialLinks !== undefined
            ? { socialLinksJson: body.socialLinks as unknown as Prisma.InputJsonValue }
            : {}),
          ...(mergedVisibility !== undefined
            ? { visibilityJson: mergedVisibility as unknown as Prisma.InputJsonValue }
            : {}),
          updatedById: req.admin!.id
        },
        include: {
          updatedBy: { select: { id: true, fullName: true, email: true } }
        }
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'website_management',
        action: 'update_website_content',
        entityType: 'WebsiteContent',
        entityId: updated.id,
        beforeJson: {
          heroTitle: existing.heroTitle,
          heroSubtitle: existing.heroSubtitle,
          tagline: existing.tagline,
          whyChooseCardsCount: normalizeWhyChooseCards(existing.whyChooseCardsJson).length,
          runningQuotesCount: normalizeRunningQuotes(existing.runningQuotesJson).length
        },
        afterJson: {
          heroTitle: updated.heroTitle,
          heroSubtitle: updated.heroSubtitle,
          tagline: updated.tagline,
          whyChooseCardsCount: normalizeWhyChooseCards(updated.whyChooseCardsJson).length,
          runningQuotesCount: normalizeRunningQuotes(updated.runningQuotesJson).length
        },
        req
      });

      res.status(200).json({ data: formatWebsiteContent(updated) });
    } catch (err) {
      next(err);
    }
  }
);

// ============================================================================
// Why Choose Us Cards CRUD
// ============================================================================

adminWebsiteRouter.post(
  '/why-choose-cards',
  requireAdminAuth,
  requirePermission('website_management:edit'),
  validateBody(whyChooseCardInputSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const existing = await ensureWebsiteContentRow();
      const cards = normalizeWhyChooseCards(existing.whyChooseCardsJson);
      if (cards.length >= 20) {
        next(new AppError(400, 'CARD_LIMIT_REACHED', 'Maximum of 20 Why Choose Us cards allowed'));
        return;
      }

      const body = req.body as z.infer<typeof whyChooseCardInputSchema>;
      const newCard = {
        id: body.id ?? `why-${crypto.randomUUID().slice(0, 8)}`,
        title: body.title,
        description: body.description,
        displayOrder: body.displayOrder,
        isVisible: body.isVisible
      };

      const nextCards = [...cards.filter((c) => c.id !== newCard.id), newCard].sort(
        (a, b) => a.displayOrder - b.displayOrder
      );

      const updated = await prisma.websiteContent.update({
        where: { id: existing.id },
        data: {
          whyChooseCardsJson: nextCards as unknown as Prisma.InputJsonValue,
          updatedById: req.admin!.id
        },
        include: {
          updatedBy: { select: { id: true, fullName: true, email: true } }
        }
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'website_management',
        action: 'create_why_choose_card',
        entityType: 'WebsiteContent',
        entityId: updated.id,
        afterJson: { cardId: newCard.id, title: newCard.title, isVisible: newCard.isVisible },
        req
      });

      res.status(201).json({ data: formatWebsiteContent(updated), card: newCard });
    } catch (err) {
      next(err);
    }
  }
);

adminWebsiteRouter.patch(
  '/why-choose-cards/:cardId',
  requireAdminAuth,
  requirePermission('website_management:edit'),
  validateBody(whyChooseCardPatchSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const cardId = req.params.cardId;
      const existing = await ensureWebsiteContentRow();
      const cards = normalizeWhyChooseCards(existing.whyChooseCardsJson);
      const target = cards.find((c) => c.id === cardId);
      if (!target) {
        next(new AppError(404, 'CARD_NOT_FOUND', 'Why Choose Us card not found'));
        return;
      }

      const body = req.body as z.infer<typeof whyChooseCardPatchSchema>;
      const edited = { ...target, ...body };
      const nextCards = cards
        .map((c) => (c.id === cardId ? edited : c))
        .sort((a, b) => a.displayOrder - b.displayOrder);

      const updated = await prisma.websiteContent.update({
        where: { id: existing.id },
        data: {
          whyChooseCardsJson: nextCards as unknown as Prisma.InputJsonValue,
          updatedById: req.admin!.id
        },
        include: {
          updatedBy: { select: { id: true, fullName: true, email: true } }
        }
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'website_management',
        action: 'update_why_choose_card',
        entityType: 'WebsiteContent',
        entityId: updated.id,
        beforeJson: { cardId: target.id, title: target.title, isVisible: target.isVisible },
        afterJson: { cardId: edited.id, title: edited.title, isVisible: edited.isVisible },
        req
      });

      res.status(200).json({ data: formatWebsiteContent(updated), card: edited });
    } catch (err) {
      next(err);
    }
  }
);

adminWebsiteRouter.delete(
  '/why-choose-cards/:cardId',
  requireAdminAuth,
  requirePermission('website_management:edit'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const cardId = req.params.cardId;
      const existing = await ensureWebsiteContentRow();
      const cards = normalizeWhyChooseCards(existing.whyChooseCardsJson);
      const target = cards.find((c) => c.id === cardId);
      if (!target) {
        next(new AppError(404, 'CARD_NOT_FOUND', 'Why Choose Us card not found'));
        return;
      }

      const nextCards = cards.filter((c) => c.id !== cardId);
      const updated = await prisma.websiteContent.update({
        where: { id: existing.id },
        data: {
          whyChooseCardsJson: nextCards as unknown as Prisma.InputJsonValue,
          updatedById: req.admin!.id
        },
        include: {
          updatedBy: { select: { id: true, fullName: true, email: true } }
        }
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'website_management',
        action: 'delete_why_choose_card',
        entityType: 'WebsiteContent',
        entityId: updated.id,
        beforeJson: { cardId: target.id, title: target.title },
        req
      });

      res.status(200).json({ data: formatWebsiteContent(updated) });
    } catch (err) {
      next(err);
    }
  }
);

// ============================================================================
// Running Quotes CRUD
// ============================================================================

adminWebsiteRouter.post(
  '/running-quotes',
  requireAdminAuth,
  requirePermission('website_management:edit'),
  validateBody(runningQuoteInputSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const existing = await ensureWebsiteContentRow();
      const quotes = normalizeRunningQuotes(existing.runningQuotesJson);
      if (quotes.length >= 30) {
        next(new AppError(400, 'QUOTE_LIMIT_REACHED', 'Maximum of 30 running quotes allowed'));
        return;
      }

      const body = req.body as z.infer<typeof runningQuoteInputSchema>;
      const newQuote = {
        id: body.id ?? `quote-${crypto.randomUUID().slice(0, 8)}`,
        quoteText: body.quoteText,
        attribution: body.attribution ?? '',
        displayOrder: body.displayOrder,
        isActive: body.isActive
      };

      const nextQuotes = [...quotes.filter((q) => q.id !== newQuote.id), newQuote].sort(
        (a, b) => a.displayOrder - b.displayOrder
      );

      const updated = await prisma.websiteContent.update({
        where: { id: existing.id },
        data: {
          runningQuotesJson: nextQuotes as unknown as Prisma.InputJsonValue,
          updatedById: req.admin!.id
        },
        include: {
          updatedBy: { select: { id: true, fullName: true, email: true } }
        }
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'website_management',
        action: 'create_running_quote',
        entityType: 'WebsiteContent',
        entityId: updated.id,
        afterJson: { quoteId: newQuote.id, isActive: newQuote.isActive },
        req
      });

      res.status(201).json({ data: formatWebsiteContent(updated), quote: newQuote });
    } catch (err) {
      next(err);
    }
  }
);

adminWebsiteRouter.patch(
  '/running-quotes/:quoteId',
  requireAdminAuth,
  requirePermission('website_management:edit'),
  validateBody(runningQuotePatchSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const quoteId = req.params.quoteId;
      const existing = await ensureWebsiteContentRow();
      const quotes = normalizeRunningQuotes(existing.runningQuotesJson);
      const target = quotes.find((q) => q.id === quoteId);
      if (!target) {
        next(new AppError(404, 'QUOTE_NOT_FOUND', 'Running quote not found'));
        return;
      }

      const body = req.body as z.infer<typeof runningQuotePatchSchema>;
      const edited = { ...target, ...body };
      const nextQuotes = quotes
        .map((q) => (q.id === quoteId ? edited : q))
        .sort((a, b) => a.displayOrder - b.displayOrder);

      const updated = await prisma.websiteContent.update({
        where: { id: existing.id },
        data: {
          runningQuotesJson: nextQuotes as unknown as Prisma.InputJsonValue,
          updatedById: req.admin!.id
        },
        include: {
          updatedBy: { select: { id: true, fullName: true, email: true } }
        }
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'website_management',
        action: 'update_running_quote',
        entityType: 'WebsiteContent',
        entityId: updated.id,
        beforeJson: { quoteId: target.id, isActive: target.isActive },
        afterJson: { quoteId: edited.id, isActive: edited.isActive },
        req
      });

      res.status(200).json({ data: formatWebsiteContent(updated), quote: edited });
    } catch (err) {
      next(err);
    }
  }
);

adminWebsiteRouter.delete(
  '/running-quotes/:quoteId',
  requireAdminAuth,
  requirePermission('website_management:edit'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const quoteId = req.params.quoteId;
      const existing = await ensureWebsiteContentRow();
      const quotes = normalizeRunningQuotes(existing.runningQuotesJson);
      const target = quotes.find((q) => q.id === quoteId);
      if (!target) {
        next(new AppError(404, 'QUOTE_NOT_FOUND', 'Running quote not found'));
        return;
      }

      const nextQuotes = quotes.filter((q) => q.id !== quoteId);
      const updated = await prisma.websiteContent.update({
        where: { id: existing.id },
        data: {
          runningQuotesJson: nextQuotes as unknown as Prisma.InputJsonValue,
          updatedById: req.admin!.id
        },
        include: {
          updatedBy: { select: { id: true, fullName: true, email: true } }
        }
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'website_management',
        action: 'delete_running_quote',
        entityType: 'WebsiteContent',
        entityId: updated.id,
        beforeJson: { quoteId: target.id },
        req
      });

      res.status(200).json({ data: formatWebsiteContent(updated) });
    } catch (err) {
      next(err);
    }
  }
);

adminWebsiteRouter.patch(
  '/publish',
  requireAdminAuth,
  requirePermission('website_management:publish'),
  validateBody(publishToggleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prisma = getPrismaClient();
      if (!prisma) {
        next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
        return;
      }

      const existing = await ensureWebsiteContentRow();
      const { isPublished } = req.body as z.infer<typeof publishToggleSchema>;

      const updated = await prisma.websiteContent.update({
        where: { id: existing.id },
        data: {
          isPublished,
          publishedAt: isPublished ? new Date() : existing.publishedAt,
          updatedById: req.admin!.id
        },
        include: {
          updatedBy: { select: { id: true, fullName: true, email: true } }
        }
      });

      await writeActivityLog({
        actorId: req.admin!.id,
        actorType: 'ADMIN',
        module: 'website_management',
        action: isPublished ? 'publish_website_content' : 'unpublish_website_content',
        entityType: 'WebsiteContent',
        entityId: updated.id,
        beforeJson: { isPublished: existing.isPublished },
        afterJson: { isPublished: updated.isPublished },
        req
      });

      res.status(200).json({ data: formatWebsiteContent(updated) });
    } catch (err) {
      next(err);
    }
  }
);

export { adminWebsiteRouter };
