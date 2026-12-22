import { Router, type NextFunction, type Request, type Response } from 'express';
import { getPrismaClient } from '../../../config/prisma';
import { AppError } from '../../../middleware/error.middleware';
import {
  isSafePublicImageUrl,
  normalizeRunningQuotes,
  normalizeVisibility,
  normalizeWhyChooseCards
} from '../../../constants/websiteDefaults';

const publicWebsiteRouter = Router();

/**
 * GET /api/v1/public/website-content
 * Read-only endpoint returning published configurable website content.
 * Returns 404 when unpublished. Filters out hidden Why Choose Us cards and
 * inactive Running Quotes, validates image URLs safely, and never exposes internal admin fields.
 */
publicWebsiteRouter.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const prisma = getPrismaClient();
    if (!prisma) {
      next(new AppError(503, 'DATABASE_UNAVAILABLE', 'Database connection is not configured'));
      return;
    }

    const content = await prisma.websiteContent.findFirst({
      where: {
        key: 'default_home',
        isPublished: true
      },
      select: {
        heroTitle: true,
        heroSubtitle: true,
        heroDescription: true,
        heroImageUrl: true,
        tagline: true,
        whyChooseHeading: true,
        whyChooseDescription: true,
        whyChooseCardsJson: true,
        runningQuotesJson: true,
        introHeading: true,
        introContent: true,
        aboutHeading: true,
        aboutContent: true,
        footerSummary: true,
        footerCopyright: true,
        publicPhone: true,
        publicEmail: true,
        publicLocation: true,
        socialLinksJson: true,
        visibilityJson: true,
        publishedAt: true
      }
    });

    if (!content) {
      next(
        new AppError(404, 'WEBSITE_CONTENT_UNAVAILABLE', 'Published website content is not available')
      );
      return;
    }

    const visibility = normalizeVisibility(content.visibilityJson);
    const safeHeroImageUrl =
      content.heroImageUrl && isSafePublicImageUrl(content.heroImageUrl)
        ? content.heroImageUrl
        : null;

    // Never expose hidden cards or inactive quotes publicly
    const visibleWhyChooseCards = normalizeWhyChooseCards(content.whyChooseCardsJson)
      .filter((card) => card.isVisible)
      .map((card) => ({
        id: card.id,
        title: card.title,
        description: card.description,
        displayOrder: card.displayOrder
      }));

    const activeRunningQuotes = normalizeRunningQuotes(content.runningQuotesJson)
      .filter((quote) => quote.isActive)
      .map((quote) => ({
        id: quote.id,
        quoteText: quote.quoteText,
        attribution: quote.attribution,
        displayOrder: quote.displayOrder
      }));

    res.setHeader('Cache-Control', 'public, max-age=30');
    res.status(200).json({
      data: {
        heroTitle: content.heroTitle,
        heroSubtitle: content.heroSubtitle,
        heroDescription: content.heroDescription,
        heroImageUrl: safeHeroImageUrl,
        tagline: content.tagline,
        whyChoose: {
          heading: content.whyChooseHeading,
          description: content.whyChooseDescription,
          cards: visibleWhyChooseCards
        },
        runningQuotes: activeRunningQuotes,
        introHeading: content.introHeading,
        introContent: content.introContent,
        aboutHeading: content.aboutHeading,
        aboutContent: content.aboutContent,
        footerSummary: content.footerSummary,
        footerCopyright: content.footerCopyright,
        publicPhone: content.publicPhone,
        publicEmail: content.publicEmail,
        publicLocation: content.publicLocation,
        socialLinks: content.socialLinksJson,
        visibility,
        publishedAt: content.publishedAt
      }
    });
  } catch (err) {
    next(err);
  }
});

export { publicWebsiteRouter };
