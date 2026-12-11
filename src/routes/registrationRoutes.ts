import { Router } from 'express';
import { registrationLimiter } from '../middleware/rateLimiters';
import { Application } from '../models/Application';
import { EventConfig } from '../models/EventConfig';
import { sendRegistrationConfirmationEmail } from '../services/emailService';
import { AppError } from '../utils/errors';
import { generateUniqueApplicationId } from '../utils/identifiers';
import { normalizeCollegeName, normalizePhone } from '../utils/sanitize';
import {
  FORBIDDEN_REGISTRATION_FIELDS,
  registrationInputSchema,
} from '../validators/schemas';

const router = Router();

router.post('/', registrationLimiter, async (req, res, next) => {
  try {
    // Explicitly reject any prohibited survey fields if injected
    if (req.body && typeof req.body === 'object') {
      for (const forbidden of FORBIDDEN_REGISTRATION_FIELDS) {
        if (forbidden in req.body) {
          throw new AppError(
            400,
            `Field '${forbidden}' is not accepted by this registration form`,
            'FORBIDDEN_FIELD'
          );
        }
      }
    }

    const config = await EventConfig.findOne({ configKey: 'primary' });
    if (!config) {
      throw new AppError(500, 'Program configuration is unavailable', 'CONFIG_MISSING');
    }

    const now = new Date();
    if (!config.isRegistrationOpen || now > new Date(config.registrationDeadline)) {
      throw new AppError(
        403,
        config.closedMessage || 'Registrations are currently closed',
        'REGISTRATIONS_CLOSED'
      );
    }

    const parsed = registrationInputSchema.parse(req.body);

    // Honeypot trap: bots often auto-fill hidden fields
    if (parsed.website && parsed.website.trim().length > 0) {
      throw new AppError(400, 'Bot verification failed', 'BOT_DETECTED');
    }

    const normalizedEmail = parsed.email.toLowerCase().trim();
    const phoneNormalized = normalizePhone(parsed.phone);
    const collegeNormalized = normalizeCollegeName(parsed.collegeName);

    const existingDuplicate = await Application.findOne({
      $or: [{ email: normalizedEmail }, { phoneNormalized }],
    }).select('email phoneNormalized');

    if (existingDuplicate) {
      const message =
        existingDuplicate.email === normalizedEmail
          ? 'An application with this email address has already been submitted'
          : 'An application with this phone or WhatsApp number has already been submitted';
      throw new AppError(409, message, 'DUPLICATE_APPLICATION');
    }

    // Resolve optional referral attribution
    let referredById = null;
    let referredByCode: string | undefined;

    if (parsed.ref) {
      const ambassador = await Application.findOne({
        referralCode: parsed.ref,
        status: 'Approved',
      }).select('_id referralCode email phoneNormalized');

      if (ambassador) {
        const isSelfReferral =
          ambassador.email === normalizedEmail ||
          ambassador.phoneNormalized === phoneNormalized;
        if (!isSelfReferral) {
          referredById = ambassador._id;
          referredByCode = ambassador.referralCode;
        }
      }
    }

    const isQrSource =
      parsed.source === 'qr' || parsed.utmSource?.toLowerCase() === 'qr';
    const resolvedSource = isQrSource
      ? 'qr'
      : referredById
        ? 'referral'
        : 'direct';

    const applicationId = await generateUniqueApplicationId();

    const application = await Application.create({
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

    const emailResult = await sendRegistrationConfirmationEmail({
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
        notice:
          'Registration confirmed. Submitting an application does not guarantee selection as a Campus Ambassador.',
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
