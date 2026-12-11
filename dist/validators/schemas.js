"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateConfigSchema = exports.applicationDecisionSchema = exports.adminLoginSchema = exports.registrationInputSchema = exports.FORBIDDEN_REGISTRATION_FIELDS = void 0;
const zod_1 = require("zod");
const Application_1 = require("../models/Application");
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
        .pipe(zod_1.z
        .string()
        .min(2, 'Full name must be at least 2 characters')
        .max(120, 'Full name must be 120 characters or fewer')),
    email: zod_1.z
        .string()
        .trim()
        .toLowerCase()
        .email('Please enter a valid email address')
        .max(180, 'Email address must be 180 characters or fewer'),
    phone: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .refine((val) => {
        const digits = (0, sanitize_1.normalizePhone)(val);
        return digits.length >= 10 && digits.length <= 15;
    }, 'Please enter a valid phone or WhatsApp number (10 to 15 digits)'),
    city: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z
        .string()
        .min(2, 'City must be at least 2 characters')
        .max(100, 'City must be 100 characters or fewer')),
    collegeName: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z
        .string()
        .min(2, 'College or institute name is required')
        .max(180, 'College or institute name must be 180 characters or fewer')),
    courseDegree: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z
        .string()
        .min(2, 'Course or degree is required')
        .max(140, 'Course or degree must be 140 characters or fewer')),
    yearOfStudy: zod_1.z.enum(Application_1.YEAR_OF_STUDY_OPTIONS, {
        errorMap: () => ({ message: 'Please select a valid current year of study' }),
    }),
    linkedinUrl: linkedinUrlSchema,
    approachedBy: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeString)
        .pipe(zod_1.z.string().max(120, 'Approached by must be 120 characters or fewer'))
        .optional(),
    agreedToTerms: zod_1.z.literal(true, {
        errorMap: () => ({
            message: 'You must agree to the Terms and Conditions',
        }),
    }),
    consentedToDataProcessing: zod_1.z.literal(true, {
        errorMap: () => ({
            message: 'You must consent to processing your registration information',
        }),
    }),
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
exports.applicationDecisionSchema = zod_1.z
    .object({
    reviewNote: zod_1.z
        .string()
        .transform(sanitize_1.sanitizeRichText)
        .pipe(zod_1.z.string().max(400))
        .optional(),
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
