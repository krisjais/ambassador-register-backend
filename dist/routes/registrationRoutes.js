"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const rateLimiters_1 = require("../middleware/rateLimiters");
const Application_1 = require("../models/Application");
const EventConfig_1 = require("../models/EventConfig");
const errors_1 = require("../utils/errors");
const identifiers_1 = require("../utils/identifiers");
const sanitize_1 = require("../utils/sanitize");
const schemas_1 = require("../validators/schemas");
const router = (0, express_1.Router)();
const BUILT_IN_KEY_SET = new Set(EventConfig_1.DEFAULT_REGISTRATION_FIELDS.map((field) => field.key));
router.post('/', rateLimiters_1.registrationLimiter, async (req, res, next) => {
    try {
        // Explicitly reject any prohibited survey fields if injected
        if (req.body && typeof req.body === 'object') {
            for (const forbidden of schemas_1.FORBIDDEN_REGISTRATION_FIELDS) {
                if (forbidden in req.body) {
                    throw new errors_1.AppError(400, `Field '${forbidden}' is not accepted by this registration form`, 'FORBIDDEN_FIELD');
                }
            }
        }
        const config = await EventConfig_1.EventConfig.findOne({ configKey: 'primary' });
        if (!config) {
            throw new errors_1.AppError(500, 'Program configuration is unavailable', 'CONFIG_MISSING');
        }
        const now = new Date();
        if (!config.isRegistrationOpen || now > new Date(config.registrationDeadline)) {
            throw new errors_1.AppError(403, config.closedMessage || 'Registrations are currently closed', 'REGISTRATIONS_CLOSED');
        }
        const parsed = schemas_1.registrationInputSchema.parse(req.body);
        // Honeypot trap: bots often auto-fill hidden fields
        if (parsed.website && parsed.website.trim().length > 0) {
            throw new errors_1.AppError(400, 'Bot verification failed', 'BOT_DETECTED');
        }
        const activeFields = (config.registrationFields && config.registrationFields.length > 0
            ? config.registrationFields
            : EventConfig_1.DEFAULT_REGISTRATION_FIELDS).filter((f) => f.enabled);
        const fieldErrors = {};
        const customFieldsToSave = {};
        for (const field of activeFields) {
            const isBuiltIn = field.isBuiltIn || BUILT_IN_KEY_SET.has(field.key);
            const rawValue = isBuiltIn
                ? parsed[field.key]
                : parsed.customFields?.[field.key];
            const value = typeof rawValue === 'string' ? rawValue.trim() : '';
            if (field.required && !value) {
                fieldErrors[field.key] = [`${field.label} is required`];
                continue;
            }
            if (!value)
                continue;
            if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                fieldErrors[field.key] = ['Please enter a valid email address'];
            }
            else if (field.type === 'tel') {
                const digits = (0, sanitize_1.normalizePhone)(value);
                if (digits.length < 10 || digits.length > 15) {
                    fieldErrors[field.key] = [
                        'Please enter a valid phone or WhatsApp number (10 to 15 digits)',
                    ];
                }
            }
            else if (field.type === 'url') {
                try {
                    const url = new URL(value);
                    if (!(url.protocol === 'https:' || url.protocol === 'http:')) {
                        fieldErrors[field.key] = ['Please enter a valid URL starting with https://'];
                    }
                    else if (field.key === 'linkedinUrl' &&
                        !url.hostname.toLowerCase().includes('linkedin.com')) {
                        fieldErrors[field.key] = [
                            'Please enter a valid LinkedIn profile URL (e.g. https://www.linkedin.com/in/username)',
                        ];
                    }
                }
                catch {
                    fieldErrors[field.key] = ['Please enter a valid URL starting with https://'];
                }
            }
            else if (field.type === 'number' && Number.isNaN(Number(value))) {
                fieldErrors[field.key] = [`${field.label} must be a valid number`];
            }
            else if (field.type === 'select' &&
                field.options &&
                field.options.length > 0 &&
                !field.options.includes(value)) {
                fieldErrors[field.key] = [`Please select a valid option for ${field.label}`];
            }
            else if (isBuiltIn &&
                ['fullName', 'city', 'collegeName', 'courseDegree'].includes(field.key) &&
                value.length < 2) {
                fieldErrors[field.key] = [`${field.label} must be at least 2 characters`];
            }
            if (!isBuiltIn) {
                customFieldsToSave[field.key] = value;
            }
        }
        if (Object.keys(fieldErrors).length > 0) {
            throw new errors_1.AppError(400, 'Please review the highlighted fields and try again', 'VALIDATION_ERROR', fieldErrors);
        }
        const normalizedEmail = parsed.email ? parsed.email.toLowerCase().trim() : '';
        const phoneNormalized = parsed.phone ? (0, sanitize_1.normalizePhone)(parsed.phone) : '';
        const collegeNormalized = parsed.collegeName
            ? (0, sanitize_1.normalizeCollegeName)(parsed.collegeName)
            : '';
        const duplicateChecks = [];
        if (normalizedEmail)
            duplicateChecks.push({ email: normalizedEmail });
        if (phoneNormalized)
            duplicateChecks.push({ phoneNormalized });
        if (duplicateChecks.length > 0) {
            const existingDuplicate = await Application_1.Application.findOne({
                $or: duplicateChecks,
            }).select('email phoneNormalized');
            if (existingDuplicate) {
                const message = normalizedEmail && existingDuplicate.email === normalizedEmail
                    ? 'An application with this email address has already been submitted'
                    : 'An application with this phone or WhatsApp number has already been submitted';
                throw new errors_1.AppError(409, message, 'DUPLICATE_APPLICATION');
            }
        }
        // Resolve optional referral attribution
        let referredById = null;
        let referredByCode;
        if (parsed.ref) {
            const ambassador = await Application_1.Application.findOne({
                referralCode: parsed.ref,
                status: 'Approved',
            }).select('_id referralCode email phoneNormalized');
            if (ambassador) {
                const isSelfReferral = (normalizedEmail && ambassador.email === normalizedEmail) ||
                    (phoneNormalized && ambassador.phoneNormalized === phoneNormalized);
                if (!isSelfReferral) {
                    referredById = ambassador._id;
                    referredByCode = ambassador.referralCode;
                }
            }
        }
        const isQrSource = parsed.source === 'qr' || parsed.utmSource?.toLowerCase() === 'qr';
        const resolvedSource = isQrSource
            ? 'qr'
            : referredById
                ? 'referral'
                : 'direct';
        const applicationId = await (0, identifiers_1.generateUniqueApplicationId)();
        const application = await Application_1.Application.create({
            applicationId,
            ...(parsed.fullName ? { fullName: parsed.fullName } : {}),
            ...(normalizedEmail ? { email: normalizedEmail } : {}),
            ...(parsed.phone ? { phone: parsed.phone } : {}),
            ...(phoneNormalized ? { phoneNormalized } : {}),
            ...(parsed.city ? { city: parsed.city } : {}),
            ...(parsed.collegeName ? { collegeName: parsed.collegeName } : {}),
            ...(collegeNormalized ? { collegeNormalized } : {}),
            ...(parsed.courseDegree ? { courseDegree: parsed.courseDegree } : {}),
            ...(parsed.yearOfStudy ? { yearOfStudy: parsed.yearOfStudy } : {}),
            ...(parsed.linkedinUrl ? { linkedinUrl: parsed.linkedinUrl } : {}),
            ...(parsed.approachedBy ? { approachedBy: parsed.approachedBy } : {}),
            ...(Object.keys(customFieldsToSave).length > 0
                ? { customFields: customFieldsToSave }
                : {}),
            agreedToTerms: true,
            consentedToDataProcessing: true,
            consentTimestamp: new Date(),
            status: 'Registered',
            source: resolvedSource,
            ...(parsed.utmSource ? { utmSource: parsed.utmSource } : {}),
            ...(parsed.utmMedium ? { utmMedium: parsed.utmMedium } : {}),
            ...(parsed.utmCampaign ? { utmCampaign: parsed.utmCampaign } : {}),
            referredBy: referredById,
            ...(referredByCode ? { referredByCode } : {}),
            confirmationEmailSent: false,
        });
        res.status(201).json({
            success: true,
            data: {
                applicationId: application.applicationId,
                fullName: application.fullName || 'Applicant',
                status: 'Registered',
                confirmationEmailSent: false,
                notice: 'Registration confirmed. Your details have been recorded.',
            },
        });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
