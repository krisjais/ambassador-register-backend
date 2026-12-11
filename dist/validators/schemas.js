"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateConfigSchema = exports.adminLoginSchema = exports.registrationInputSchema = exports.FORBIDDEN_REGISTRATION_FIELDS = void 0;
const zod_1 = require("zod");
const EventConfig_1 = require("../models/EventConfig");
const sanitize_1 = require("../utils/sanitize");
exports.FORBIDDEN_REGISTRATION_FIELDS = [
    'previousAmbassadorExperience',
    'previousExperience',
    'whyBecomeAmbassador',
    'whyDoYouWantToBecomeACampusAmbassador',
    'motivation',
    'howDidYouHear',
    'howDidYouHearAboutUs',
    'referralSourceSurvey',
];
const linkedinUrlSchema = zod_1.z
    .string()
    .trim()
    .max(300, 'LinkedIn URL must be 300 characters or fewer')
    .optional()
    .or(zod_1.z.literal(''))
    .refine((val) => {
    if (!val)
        return true;
    try {
        const parsed = new URL(val);
        return ((parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
            parsed.hostname.toLowerCase().includes('linkedin.com'));
    }
    catch {
        return false;
    }
}, 'Please enter a valid LinkedIn profile URL (e.g. https://www.linkedin.com/in/username)');
exports.registrationInputSchema = zod_1.z
    .object({
    fullName: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z.string().max(120, 'Full name must be 120 characters or fewer'))
        .optional(),
    email: zod_1.z
        .string()
        .trim()
        .toLowerCase()
        .max(180, 'Email address must be 180 characters or fewer')
        .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), 'Please enter a valid email address')
        .optional(),
    phone: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .refine((val) => {
        if (!val)
            return true;
        const digits = (0, sanitize_1.normalizePhone)(val);
        return digits.length >= 10 && digits.length <= 15;
    }, 'Please enter a valid phone or WhatsApp number (10 to 15 digits)')
        .optional(),
    city: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z.string().max(100, 'City must be 100 characters or fewer'))
        .optional(),
    collegeName: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z.string().max(180, 'College or institute name must be 180 characters or fewer'))
        .optional(),
    courseDegree: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z.string().max(140, 'Course or degree must be 140 characters or fewer'))
        .optional(),
    yearOfStudy: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z.string().max(120))
        .optional(),
    linkedinUrl: linkedinUrlSchema,
    approachedBy: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z.string().max(120, 'Approached by must be 120 characters or fewer'))
        .optional(),
    customFields: zod_1.z
        .record(zod_1.z.string(), zod_1.z.string().transform(sanitize_1.sanitizeRichText).pipe(zod_1.z.string().max(1000)))
        .optional(),
    agreedToTerms: zod_1.z
        .boolean()
        .refine((val) => val === true, 'You must agree to the Terms and Conditions'),
    consentedToDataProcessing: zod_1.z
        .boolean()
        .refine((val) => val === true, 'You must consent to processing your registration information'),
    source: zod_1.z.enum(['qr', 'referral', 'direct']).optional(),
    utmSource: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z.string().max(80))
        .optional(),
    utmMedium: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z.string().max(80))
        .optional(),
    utmCampaign: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z.string().max(100))
        .optional(),
    ref: zod_1.z
        .string()
        .transform((val) => (0, sanitize_1.sanitizeString)(val).toUpperCase())
        .pipe(zod_1.z.string().max(40))
        .optional(),
    website: zod_1.z.string().optional(), // Honeypot field
})
    .strict();
exports.adminLoginSchema = zod_1.z
    .object({
    email: zod_1.z.string().trim().toLowerCase().email('Valid email is required'),
    password: zod_1.z.string().min(1, 'Password is required'),
})
    .strict();
exports.updateConfigSchema = zod_1.z
    .object({
    eventName: zod_1.z.string().transform(sanitize_1.sanitizeString).pipe(zod_1.z.string().min(2).max(120)).optional(),
    eventSubtitle: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z.string().min(2).max(200))
        .optional(),
    eventDates: zod_1.z.string().transform(sanitize_1.sanitizeString).pipe(zod_1.z.string().min(2).max(120)).optional(),
    eventLocation: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z.string().min(2).max(160))
        .optional(),
    programIntroduction: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeRichText)
        .pipe(zod_1.z.string().min(10).max(1200))
        .optional(),
    registrationDeadline: zod_1.z
        .string()
        .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid registration deadline date')
        .optional(),
    isRegistrationOpen: zod_1.z.boolean().optional(),
    closedMessage: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeRichText)
        .pipe(zod_1.z.string().min(5).max(400))
        .optional(),
    defaultQrCampaign: zod_1.z
        .string()
        .transform((v) => (0, sanitize_1.sanitizeString)(v).replace(/[^a-zA-Z0-9_-]/g, '_'))
        .pipe(zod_1.z.string().min(2).max(80))
        .optional(),
    registrationFields: zod_1.z
        .array(zod_1.z.object({
        key: zod_1.z
            .string()
            .transform((v) => (0, sanitize_1.sanitizeString)(v)
            .replace(/[^a-zA-Z0-9_]/g, '_')
            .replace(/^_+|_+$/g, ''))
            .pipe(zod_1.z.string().min(1, 'Field key is required').max(60)),
        label: zod_1.z
            .string()
            .transform(sanitize_1.sanitizeString)
            .pipe(zod_1.z.string().min(1, 'Field label is required').max(120)),
        type: zod_1.z.enum(EventConfig_1.FORM_FIELD_TYPES),
        placeholder: zod_1.z
            .string()
            .transform(sanitize_1.sanitizeString)
            .pipe(zod_1.z.string().max(160))
            .optional()
            .default(''),
        required: zod_1.z.boolean(),
        enabled: zod_1.z.boolean(),
        isBuiltIn: zod_1.z.boolean().default(false),
        options: zod_1.z
            .array(zod_1.z.string().transform(sanitize_1.sanitizeString).pipe(zod_1.z.string().min(1).max(120)))
            .max(30)
            .optional(),
    }))
        .min(1)
        .max(30)
        .optional(),
    benefits: zod_1.z
        .array(zod_1.z.object({
        title: zod_1.z.string().transform(sanitize_1.sanitizeString).pipe(zod_1.z.string().min(2).max(100)),
        description: zod_1.z
            .string()
            .transform(sanitize_1.sanitizeRichText)
            .pipe(zod_1.z.string().min(5).max(300)),
    }))
        .min(1)
        .max(12)
        .optional(),
    responsibilities: zod_1.z
        .array(zod_1.z.string().transform(sanitize_1.sanitizeRichText).pipe(zod_1.z.string().min(4).max(260)))
        .min(1)
        .max(12)
        .optional(),
    eligibilityCriteria: zod_1.z
        .array(zod_1.z.string().transform(sanitize_1.sanitizeRichText).pipe(zod_1.z.string().min(4).max(260)))
        .min(1)
        .max(12)
        .optional(),
    faqs: zod_1.z
        .array(zod_1.z.object({
        question: zod_1.z.string().transform(sanitize_1.sanitizeString).pipe(zod_1.z.string().min(4).max(240)),
        answer: zod_1.z.string().transform(sanitize_1.sanitizeRichText).pipe(zod_1.z.string().min(4).max(600)),
    }))
        .min(1)
        .max(15)
        .optional(),
    contact: zod_1.z
        .object({
        email: zod_1.z.string().trim().email(),
        phone: zod_1.z.string().transform(sanitize_1.sanitizeString).pipe(zod_1.z.string().min(6).max(40)),
        officeHours: zod_1.z.string().transform(sanitize_1.sanitizeString).pipe(zod_1.z.string().min(3).max(120)),
        coordinatorName: zod_1.z.string().transform(sanitize_1.sanitizeString).pipe(zod_1.z.string().min(2).max(120)),
    })
        .optional(),
})
    .strict();
