import { Router } from 'express';
import { env } from '../config/env';
import { Application } from '../models/Application';
import { DEFAULT_REGISTRATION_FIELDS, EventConfig } from '../models/EventConfig';
import { generateQrPreviewData } from '../services/qrService';

const router = Router();

router.get('/config', async (_req, res, next) => {
  try {
    const config = await EventConfig.findOne({ configKey: 'primary' }).lean();
    if (!config) {
      res.status(404).json({
        success: false,
        error: { code: 'CONFIG_NOT_FOUND', message: 'Program configuration not found' },
      });
      return;
    }

    const now = new Date();
    const deadlinePassed = now > new Date(config.registrationDeadline);
    const canAcceptRegistrations = Boolean(config.isRegistrationOpen) && !deadlinePassed;

    res.json({
      success: true,
      data: {
        eventName: config.eventName,
        eventSubtitle: config.eventSubtitle,
        eventDates: config.eventDates,
        eventLocation: config.eventLocation,
        programIntroduction: config.programIntroduction,
        registrationDeadline: config.registrationDeadline,
        isRegistrationOpen: config.isRegistrationOpen,
        deadlinePassed,
        canAcceptRegistrations,
        closedMessage: config.closedMessage,
        defaultQrCampaign: config.defaultQrCampaign,
        registrationFields:
          config.registrationFields && config.registrationFields.length > 0
            ? config.registrationFields
            : DEFAULT_REGISTRATION_FIELDS,
        benefits: config.benefits,
        responsibilities: config.responsibilities,
        eligibilityCriteria: config.eligibilityCriteria,
        faqs: config.faqs,
        contact: config.contact,
        publicAppUrl: env.publicAppUrl,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/referral/:code', async (req, res, next) => {
  try {
    const code = String(req.params.code || '')
      .trim()
      .toUpperCase();

    if (!code || code.length > 40) {
      res.json({ success: true, data: { valid: false } });
      return;
    }

    // Only verify existence of an Approved ambassador without exposing any PII
    const exists = await Application.exists({
      referralCode: code,
      status: 'Approved',
    });

    res.json({
      success: true,
      data: {
        valid: Boolean(exists),
        ...(exists ? { referralCode: code } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/qr-specimen', async (_req, res, next) => {
  try {
    const config = await EventConfig.findOne({ configKey: 'primary' })
      .select('defaultQrCampaign')
      .lean();
    const preview = await generateQrPreviewData({
      campaign: config?.defaultQrCampaign || 'campus_poster_2026',
      medium: 'poster',
    });
    res.json({
      success: true,
      data: {
        targetUrl: preview.targetUrl,
        svg: preview.svg,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
