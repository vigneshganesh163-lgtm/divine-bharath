import crypto from 'crypto';
import { z } from 'zod';

export const dateOnlyRegex = /^\d{4}-\d{2}-\d{2}$/;
export const time24Regex = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
export const e164PhoneRegex = /^\+[1-9][0-9]{6,14}$/;
export const idempotencyKeyRegex = /^[A-Za-z0-9_:-]{8,100}$/;

function isValidPastOrTodayDate(val: string): boolean {
  if (!dateOnlyRegex.test(val)) return false;
  const [yStr, mStr, dStr] = val.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) {
    return false;
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d) {
    return false;
  }
  const endOfTodayUtc = new Date();
  endOfTodayUtc.setUTCHours(23, 59, 59, 999);
  return y >= 1900 && dt <= endOfTodayUtc;
}

export const astrologyDetailsInputSchema = z
  .object({
    consultationType: z
      .string()
      .trim()
      .max(80)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    birthDate: z
      .string()
      .regex(dateOnlyRegex, 'Birth date must be in YYYY-MM-DD format')
      .refine(isValidPastOrTodayDate, 'Birth date must be a valid date on or before today'),
    birthTime: z
      .string()
      .trim()
      .regex(time24Regex, 'Birth time must be in 24-hour HH:MM format')
      .optional()
      .or(z.literal('').transform(() => undefined)),
    birthPlace: z.string().trim().min(2, 'Birthplace is required').max(200),
    requestDescription: z
      .string()
      .trim()
      .max(2000)
      .optional()
      .or(z.literal('').transform(() => undefined))
  })
  .strict();

export const yogaWellnessDetailsInputSchema = z
  .object({
    requestedProgram: z.string().trim().min(2, 'Requested programme or service is required').max(200),
    preferredSchedule: z.string().trim().min(2, 'Preferred schedule is required').max(150),
    enquiryDescription: z
      .string()
      .trim()
      .max(2000)
      .optional()
      .or(z.literal('').transform(() => undefined))
  })
  .strict();

export const guestPhoneE164Schema = z
  .string()
  .trim()
  .regex(
    e164PhoneRegex,
    'Phone number must be in valid international E.164 format (e.g., +919876543210)'
  );

export const guestEmailOptionalSchema = z
  .string()
  .trim()
  .email('Please provide a valid email address')
  .max(255)
  .optional()
  .or(z.literal('').transform(() => undefined));

export const publicCreateEnquirySchema = z
  .object({
    serviceSlug: z.string().trim().min(1, 'Please select a service').max(120),
    guestFullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(150),
    guestPhoneE164: guestPhoneE164Schema,
    guestEmail: guestEmailOptionalSchema,
    guestCity: z
      .string()
      .trim()
      .max(120)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    preferredLanguage: z.enum(['EN', 'TA', 'HI']).default('EN'),
    message: z
      .string()
      .trim()
      .max(2000)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    astrologyDetails: astrologyDetailsInputSchema.optional(),
    yogaWellnessDetails: yogaWellnessDetailsInputSchema.optional()
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.serviceSlug === 'astrology') {
      if (!data.astrologyDetails) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['astrologyDetails'],
          message: 'Astrology enquiries require birth date and birthplace details'
        });
      }
      if (data.yogaWellnessDetails) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['yogaWellnessDetails'],
          message: 'yogaWellnessDetails can only be provided for Yoga & Wellness'
        });
      }
      return;
    }

    if (data.serviceSlug === 'yoga-wellness') {
      if (!data.yogaWellnessDetails) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['yogaWellnessDetails'],
          message: 'Yoga & Wellness enquiries require requested programme and preferred schedule'
        });
      }
      if (data.astrologyDetails) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['astrologyDetails'],
          message: 'astrologyDetails can only be provided for Astrology'
        });
      }
      return;
    }

    if (data.astrologyDetails) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['astrologyDetails'],
        message: 'astrologyDetails can only be provided for the Astrology service'
      });
    }
    if (data.yogaWellnessDetails) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['yogaWellnessDetails'],
        message: 'yogaWellnessDetails can only be provided for the Yoga & Wellness service'
      });
    }
    if (!data.message || data.message.trim().length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['message'],
        message: 'Please provide an enquiry description (at least 3 characters)'
      });
    }
  });

export const adminCreateGuestEnquirySchema = z
  .object({
    serviceSlug: z.string().trim().min(1).max(120),
    guestFullName: z.string().trim().min(2, 'Full name is required').max(150),
    guestPhoneE164: guestPhoneE164Schema,
    guestEmail: guestEmailOptionalSchema,
    guestCity: z
      .string()
      .trim()
      .max(120)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    preferredLanguage: z.enum(['EN', 'TA', 'HI']).default('EN'),
    source: z.enum(['WEBSITE', 'WHATSAPP', 'PHONE', 'ADMIN']).default('ADMIN'),
    priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
    message: z.string().trim().max(2000).optional(),
    astrologyDetails: astrologyDetailsInputSchema.optional(),
    yogaWellnessDetails: yogaWellnessDetailsInputSchema.optional()
  })
  .superRefine((data, ctx) => {
    if (data.serviceSlug === 'astrology' && !data.astrologyDetails) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['astrologyDetails'],
        message: 'Astrology enquiries require birth date and birthplace details'
      });
    }
    if (data.serviceSlug !== 'astrology' && data.astrologyDetails) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['astrologyDetails'],
        message: 'astrologyDetails can only be provided for the Astrology service'
      });
    }
    if (data.serviceSlug === 'yoga-wellness' && !data.yogaWellnessDetails) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['yogaWellnessDetails'],
        message: 'Yoga & Wellness enquiries require requested programme and preferred schedule'
      });
    }
    if (data.serviceSlug !== 'yoga-wellness' && data.yogaWellnessDetails) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['yogaWellnessDetails'],
        message: 'yogaWellnessDetails can only be provided for the Yoga & Wellness service'
      });
    }
  });

export function generateEnquiryReferenceCode(serviceSlug: string): string {
  const prefix = serviceSlug.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X');
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DB-${prefix}-${year}-${suffix}`;
}
