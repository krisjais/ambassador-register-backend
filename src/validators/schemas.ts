import { z } from 'zod';
import { FORM_FIELD_TYPES } from '../models/EventConfig';
import { normalizePhone, sanitizeRichText, sanitizeString } from '../utils/sanitize';

export const FORBIDDEN_REGISTRATION_FIELDS = [
  'previousAmbassadorExperience',
  'previousExperience',
  'whyBecomeAmbassador',
  'whyDoYouWantToBecomeACampusAmbassador',
  'motivation',
  'howDidYouHear',
  'howDidYouHearAboutUs',
  'referralSourceSurvey',
] as const;

const linkedinUrlSchema = z
  .string()
  .trim()
  .max(300, 'LinkedIn URL must be 300 characters or fewer')
  .optional()
  .or(z.literal(''))
  .refine((val) => {
    if (!val) return true;
    try {
      const parsed = new URL(val);
      return (
        (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
        parsed.hostname.toLowerCase().includes('linkedin.com')
      );
    } catch {
      return false;
    }
  }, 'Please enter a valid LinkedIn profile URL (e.g. https://www.linkedin.com/in/username)');

export const registrationInputSchema = z
  .object({
    fullName: z
      .string()
      .transform(sanitizeString)
      .pipe(z.string().max(120, 'Full name must be 120 characters or fewer'))
      .optional(),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(180, 'Email address must be 180 characters or fewer')
      .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), 'Please enter a valid email address')
      .optional(),
    phone: z
      .string()
      .transform(sanitizeString)
      .refine((val) => {
        if (!val) return true;
        const digits = normalizePhone(val);
        return digits.length >= 10 && digits.length <= 15;
      }, 'Please enter a valid phone or WhatsApp number (10 to 15 digits)')
      .optional(),
    city: z
      .string()
      .transform(sanitizeString)
      .pipe(z.string().max(100, 'City must be 100 characters or fewer'))
      .optional(),
    collegeName: z
      .string()
      .transform(sanitizeString)
      .pipe(z.string().max(180, 'College or institute name must be 180 characters or fewer'))
      .optional(),
    courseDegree: z
      .string()
      .transform(sanitizeString)
      .pipe(z.string().max(140, 'Course or degree must be 140 characters or fewer'))
      .optional(),
    yearOfStudy: z
      .string()
      .transform(sanitizeString)
      .pipe(z.string().max(120))
      .optional(),
    linkedinUrl: linkedinUrlSchema,
    approachedBy: z
      .string()
      .transform(sanitizeString)
      .pipe(z.string().max(120, 'Approached by must be 120 characters or fewer'))
      .optional(),
    customFields: z
      .record(
        z.string(),
        z.string().transform(sanitizeRichText).pipe(z.string().max(1000))
      )
      .optional(),
    agreedToTerms: z
      .boolean()
      .refine((val) => val === true, 'You must agree to the Terms and Conditions'),
    consentedToDataProcessing: z
      .boolean()
      .refine(
        (val) => val === true,
        'You must consent to processing your registration information'
      ),
    source: z.enum(['qr', 'referral', 'direct']).optional(),
    utmSource: z
      .string()
      .transform(sanitizeString)
      .pipe(z.string().max(80))
      .optional(),
    utmMedium: z
      .string()
      .transform(sanitizeString)
      .pipe(z.string().max(80))
      .optional(),
    utmCampaign: z
      .string()
      .transform(sanitizeString)
      .pipe(z.string().max(100))
      .optional(),
    ref: z
      .string()
      .transform((val) => sanitizeString(val).toUpperCase())
      .pipe(z.string().max(40))
      .optional(),
    website: z.string().optional(), // Honeypot field
  })
  .strict();

export const adminLoginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Valid email is required'),
    password: z.string().min(1, 'Password is required'),
  })
  .strict();

export const updateConfigSchema = z
  .object({
    eventName: z.string().transform(sanitizeString).pipe(z.string().min(2).max(120)).optional(),
    eventSubtitle: z
      .string()
      .transform(sanitizeString)
      .pipe(z.string().min(2).max(200))
      .optional(),
    eventDates: z.string().transform(sanitizeString).pipe(z.string().min(2).max(120)).optional(),
    eventLocation: z
      .string()
      .transform(sanitizeString)
      .pipe(z.string().min(2).max(160))
      .optional(),
    programIntroduction: z
      .string()
      .transform(sanitizeRichText)
      .pipe(z.string().min(10).max(1200))
      .optional(),
    registrationDeadline: z
      .string()
      .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid registration deadline date')
      .optional(),
    isRegistrationOpen: z.boolean().optional(),
    closedMessage: z
      .string()
      .transform(sanitizeRichText)
      .pipe(z.string().min(5).max(400))
      .optional(),
    defaultQrCampaign: z
      .string()
      .transform((v) => sanitizeString(v).replace(/[^a-zA-Z0-9_-]/g, '_'))
      .pipe(z.string().min(2).max(80))
      .optional(),
    registrationFields: z
      .array(
        z.object({
          key: z
            .string()
            .transform((v) =>
              sanitizeString(v)
                .replace(/[^a-zA-Z0-9_]/g, '_')
                .replace(/^_+|_+$/g, '')
            )
            .pipe(z.string().min(1, 'Field key is required').max(60)),
          label: z
            .string()
            .transform(sanitizeString)
            .pipe(z.string().min(1, 'Field label is required').max(120)),
          type: z.enum(FORM_FIELD_TYPES),
          placeholder: z
            .string()
            .transform(sanitizeString)
            .pipe(z.string().max(160))
            .optional()
            .default(''),
          required: z.boolean(),
          enabled: z.boolean(),
          isBuiltIn: z.boolean().default(false),
          options: z
            .array(z.string().transform(sanitizeString).pipe(z.string().min(1).max(120)))
            .max(30)
            .optional(),
        })
      )
      .min(1)
      .max(30)
      .optional(),
    benefits: z
      .array(
        z.object({
          title: z.string().transform(sanitizeString).pipe(z.string().min(2).max(100)),
          description: z
            .string()
            .transform(sanitizeRichText)
            .pipe(z.string().min(5).max(300)),
        })
      )
      .min(1)
      .max(12)
      .optional(),
    responsibilities: z
      .array(z.string().transform(sanitizeRichText).pipe(z.string().min(4).max(260)))
      .min(1)
      .max(12)
      .optional(),
    eligibilityCriteria: z
      .array(z.string().transform(sanitizeRichText).pipe(z.string().min(4).max(260)))
      .min(1)
      .max(12)
      .optional(),
    faqs: z
      .array(
        z.object({
          question: z.string().transform(sanitizeString).pipe(z.string().min(4).max(240)),
          answer: z.string().transform(sanitizeRichText).pipe(z.string().min(4).max(600)),
        })
      )
      .min(1)
      .max(15)
      .optional(),
    contact: z
      .object({
        email: z.string().trim().email(),
        phone: z.string().transform(sanitizeString).pipe(z.string().min(6).max(40)),
        officeHours: z.string().transform(sanitizeString).pipe(z.string().min(3).max(120)),
        coordinatorName: z.string().transform(sanitizeString).pipe(z.string().min(2).max(120)),
      })
      .optional(),
  })
  .strict();
