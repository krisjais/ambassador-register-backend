"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const rateLimiters_1 = require("../middleware/rateLimiters");
const Application_1 = require("../models/Application");
const EventConfig_1 = require("../models/EventConfig");
const emailService_1 = require("../services/emailService");
const errors_1 = require("../utils/errors");
const identifiers_1 = require("../utils/identifiers");
const sanitize_1 = require("../utils/sanitize");
const schemas_1 = require("../validators/schemas");
const router = (0, express_1.Router)();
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
        const normalizedEmail = parsed.email.toLowerCase().trim();
        const phoneNormalized = (0, sanitize_1.normalizePhone)(parsed.phone);
        const collegeNormalized = (0, sanitize_1.normalizeCollegeName)(parsed.collegeName);
        const existingDuplicate = await Application_1.Application.findOne({
            $or: [{ email: normalizedEmail }, { phoneNormalized }],
        }).select('email phoneNormalized');
        if (existingDuplicate) {
            const message = existingDuplicate.email === normalizedEmail
                ? 'An application with this email address has already been submitted'
                : 'An application with this phone or WhatsApp number has already been submitted';
            throw new errors_1.AppError(409, message, 'DUPLICATE_APPLICATION');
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
                const isSelfReferral = ambassador.email === normalizedEmail ||
                    ambassador.phoneNormalized === phoneNormalized;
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
            fullName: parsed.fullName,
            email: normalizedEmail,
            phone: parsed.phone,
            phoneNormalized,
            city: parsed.city,
            collegeName: parsed.collegeName,
            collegeNormalized,
            courseDegree: parsed.courseDegree,
            yearOfStudy: parsed.yearOfStudy,
            ...(parsed.linkedinUrl ? { linkedinUrl: parsed.linkedinUrl } : {}),
            ...(parsed.approachedBy ? { approachedBy: parsed.approachedBy } : {}),
            agreedToTerms: true,
            consentedToDataProcessing: true,
            consentTimestamp: new Date(),
            status: 'Pending Review',
            source: resolvedSource,
            ...(parsed.utmSource ? { utmSource: parsed.utmSource } : {}),
            ...(parsed.utmMedium ? { utmMedium: parsed.utmMedium } : {}),
            ...(parsed.utmCampaign ? { utmCampaign: parsed.utmCampaign } : {}),
            referredBy: referredById,
            ...(referredByCode ? { referredByCode } : {}),
        });
        const emailResult = await (0, emailService_1.sendRegistrationConfirmationEmail)({
            to: application.email,
            fullName: application.fullName,
            applicationId: application.applicationId,
            eventName: config.eventName,
            collegeName: application.collegeName,
        });
        application.confirmationEmailSent = emailResult.sent;
        if (!emailResult.sent && emailResult.error) {
            application.lastEmailError = emailResult.error.slice(0, 380);
        }
        await application.save();
        res.status(201).json({
            success: true,
            data: {
                applicationId: application.applicationId,
                fullName: application.fullName,
                status: application.status,
                confirmationEmailSent: application.confirmationEmailSent,
                notice: 'Registration confirmed. Submitting an application does not guarantee selection as a Campus Ambassador.',
            },
        });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
