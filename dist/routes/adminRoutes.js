"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const exceljs_1 = __importDefault(require("exceljs"));
const express_1 = require("express");
const mongoose_1 = require("mongoose");
const env_1 = require("../config/env");
const auth_1 = require("../middleware/auth");
const Application_1 = require("../models/Application");
const AuditLog_1 = require("../models/AuditLog");
const EventConfig_1 = require("../models/EventConfig");
const auditService_1 = require("../services/auditService");
const emailService_1 = require("../services/emailService");
const qrService_1 = require("../services/qrService");
const errors_1 = require("../utils/errors");
const identifiers_1 = require("../utils/identifiers");
const sanitize_1 = require("../utils/sanitize");
const schemas_1 = require("../validators/schemas");
const router = (0, express_1.Router)();
router.use(auth_1.requireAdminAuth);
function escapeRegex(input) {
    return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function buildApplicationFilter(query) {
    const filter = {};
    if (typeof query.status === 'string' &&
        Application_1.APPLICATION_STATUSES.includes(query.status)) {
        filter.status = query.status;
    }
    if (typeof query.yearOfStudy === 'string' &&
        Application_1.YEAR_OF_STUDY_OPTIONS.includes(query.yearOfStudy)) {
        filter.yearOfStudy = query.yearOfStudy;
    }
    if (typeof query.source === 'string' &&
        ['qr', 'referral', 'direct'].includes(query.source)) {
        filter.source = query.source;
    }
    if (typeof query.q === 'string' && query.q.trim().length > 0) {
        const safeQ = escapeRegex((0, sanitize_1.sanitizeString)(query.q));
        const regex = new RegExp(safeQ, 'i');
        filter.$or = [
            { applicationId: regex },
            { fullName: regex },
            { email: regex },
            { phone: regex },
            { city: regex },
            { collegeName: regex },
            { courseDegree: regex },
            { approachedBy: regex },
            { ambassadorId: regex },
            { referralCode: regex },
        ];
    }
    return filter;
}
function escapeCsvCell(value) {
    const str = value === null || value === undefined ? '' : String(value);
    const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    if (/[",\n\r]/.test(formulaSafe)) {
        return `"${formulaSafe.replace(/"/g, '""')}"`;
    }
    return formulaSafe;
}
function findApplicationByIdOrCode(idOrCode) {
    if (mongoose_1.Types.ObjectId.isValid(idOrCode)) {
        return Application_1.Application.findById(idOrCode);
    }
    return Application_1.Application.findOne({ applicationId: idOrCode });
}
router.get('/stats', async (_req, res, next) => {
    try {
        const [summary] = await Application_1.Application.aggregate([
            {
                $group: {
                    _id: null,
                    totalApplications: { $sum: 1 },
                    pendingApplications: {
                        $sum: { $cond: [{ $eq: ['$status', 'Pending Review'] }, 1, 0] },
                    },
                    approvedApplications: {
                        $sum: { $cond: [{ $eq: ['$status', 'Approved'] }, 1, 0] },
                    },
                    rejectedApplications: {
                        $sum: { $cond: [{ $eq: ['$status', 'Rejected'] }, 1, 0] },
                    },
                    qrRegistrations: {
                        $sum: { $cond: [{ $eq: ['$source', 'qr'] }, 1, 0] },
                    },
                    referralRegistrations: {
                        $sum: { $cond: [{ $ne: ['$referredBy', null] }, 1, 0] },
                    },
                    colleges: { $addToSet: '$collegeNormalized' },
                },
            },
            {
                $project: {
                    _id: 0,
                    totalApplications: 1,
                    pendingApplications: 1,
                    approvedApplications: 1,
                    rejectedApplications: 1,
                    qrRegistrations: 1,
                    referralRegistrations: 1,
                    participatingColleges: { $size: '$colleges' },
                },
            },
        ]);
        res.json({
            success: true,
            data: summary || {
                totalApplications: 0,
                pendingApplications: 0,
                approvedApplications: 0,
                rejectedApplications: 0,
                participatingColleges: 0,
                qrRegistrations: 0,
                referralRegistrations: 0,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.get('/applications', async (req, res, next) => {
    try {
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
        const skip = (page - 1) * limit;
        const allowedSortFields = new Set([
            'createdAt',
            'fullName',
            'collegeName',
            'city',
            'status',
            'yearOfStudy',
        ]);
        const sortBy = typeof req.query.sortBy === 'string' && allowedSortFields.has(req.query.sortBy)
            ? req.query.sortBy
            : 'createdAt';
        const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
        const filter = buildApplicationFilter(req.query);
        const [items, total] = await Promise.all([
            Application_1.Application.find(filter)
                .sort({ [sortBy]: sortOrder })
                .skip(skip)
                .limit(limit)
                .select('applicationId fullName email phone city collegeName courseDegree yearOfStudy linkedinUrl approachedBy agreedToTerms consentedToDataProcessing status source utmSource utmMedium utmCampaign referredByCode ambassadorId referralCode referralLink approvedAt rejectedAt reviewNote confirmationEmailSent approvalEmailSent lastEmailError createdAt updatedAt')
                .lean(),
            Application_1.Application.countDocuments(filter),
        ]);
        res.json({
            success: true,
            data: {
                items,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.max(Math.ceil(total / limit), 1),
                },
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.get('/applications/:id', async (req, res, next) => {
    try {
        const application = await findApplicationByIdOrCode(req.params.id).lean();
        if (!application) {
            throw new errors_1.AppError(404, 'Application not found', 'APPLICATION_NOT_FOUND');
        }
        let referredByAmbassador = null;
        if (application.referredBy) {
            referredByAmbassador = await Application_1.Application.findById(application.referredBy)
                .select('applicationId fullName ambassadorId referralCode collegeName')
                .lean();
        }
        let verifiedReferralCount = 0;
        if (application.status === 'Approved') {
            verifiedReferralCount = await Application_1.Application.countDocuments({
                referredBy: application._id,
            });
        }
        res.json({
            success: true,
            data: {
                application,
                referredByAmbassador,
                verifiedReferralCount,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.post('/applications/:id/approve', (0, auth_1.requireRole)(['super_admin', 'reviewer']), async (req, res, next) => {
    try {
        const { reviewNote } = schemas_1.applicationDecisionSchema.parse(req.body || {});
        const application = await findApplicationByIdOrCode(req.params.id);
        if (!application) {
            throw new errors_1.AppError(404, 'Application not found', 'APPLICATION_NOT_FOUND');
        }
        if (application.status === 'Approved') {
            throw new errors_1.AppError(409, 'This application has already been approved', 'ALREADY_APPROVED');
        }
        const config = await EventConfig_1.EventConfig.findOne({ configKey: 'primary' }).select('eventName');
        const { ambassadorId, referralCode } = await (0, identifiers_1.generateUniqueAmbassadorCredentials)();
        const referralLink = `${env_1.env.publicAppUrl}/register?ref=${referralCode}`;
        application.status = 'Approved';
        application.ambassadorId = ambassadorId;
        application.referralCode = referralCode;
        application.referralLink = referralLink;
        application.approvedAt = new Date();
        application.rejectedAt = null;
        application.reviewedBy = new mongoose_1.Types.ObjectId(req.admin.id);
        if (reviewNote !== undefined) {
            application.reviewNote = reviewNote;
        }
        const emailResult = await (0, emailService_1.sendAmbassadorApprovalEmail)({
            to: application.email,
            fullName: application.fullName,
            eventName: config?.eventName || 'Meridian Summit 2026',
            ambassadorId,
            referralCode,
            referralLink,
        });
        application.approvalEmailSent = emailResult.sent;
        if (!emailResult.sent && emailResult.error) {
            application.lastEmailError = emailResult.error.slice(0, 380);
        }
        await application.save();
        await (0, auditService_1.recordAuditLog)({
            req,
            actorId: req.admin.id,
            actorEmail: req.admin.email,
            actorRole: req.admin.role,
            action: 'APPLICATION_APPROVED',
            targetType: 'Application',
            targetId: application.applicationId,
            details: {
                ambassadorId,
                referralCode,
                approvalEmailSent: emailResult.sent,
            },
        });
        res.json({
            success: true,
            data: {
                application,
                approvalEmailSent: emailResult.sent,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.post('/applications/:id/reject', (0, auth_1.requireRole)(['super_admin', 'reviewer']), async (req, res, next) => {
    try {
        const { reviewNote } = schemas_1.applicationDecisionSchema.parse(req.body || {});
        const application = await findApplicationByIdOrCode(req.params.id);
        if (!application) {
            throw new errors_1.AppError(404, 'Application not found', 'APPLICATION_NOT_FOUND');
        }
        if (application.status === 'Approved') {
            throw new errors_1.AppError(409, 'Approved ambassadors cannot be rejected via status toggle', 'CANNOT_REJECT_APPROVED');
        }
        const config = await EventConfig_1.EventConfig.findOne({ configKey: 'primary' }).select('eventName');
        application.status = 'Rejected';
        application.rejectedAt = new Date();
        application.reviewedBy = new mongoose_1.Types.ObjectId(req.admin.id);
        if (reviewNote !== undefined) {
            application.reviewNote = reviewNote;
        }
        const emailResult = await (0, emailService_1.sendApplicationRejectionEmail)({
            to: application.email,
            fullName: application.fullName,
            eventName: config?.eventName || 'Meridian Summit 2026',
            applicationId: application.applicationId,
        });
        if (!emailResult.sent && emailResult.error) {
            application.lastEmailError = emailResult.error.slice(0, 380);
        }
        await application.save();
        await (0, auditService_1.recordAuditLog)({
            req,
            actorId: req.admin.id,
            actorEmail: req.admin.email,
            actorRole: req.admin.role,
            action: 'APPLICATION_REJECTED',
            targetType: 'Application',
            targetId: application.applicationId,
            details: { reviewNote: reviewNote || null },
        });
        res.json({
            success: true,
            data: {
                application,
                rejectionEmailSent: emailResult.sent,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.get('/referrals', async (_req, res, next) => {
    try {
        const ambassadors = await Application_1.Application.aggregate([
            {
                $match: {
                    status: 'Approved',
                    ambassadorId: { $exists: true, $ne: null },
                },
            },
            {
                $lookup: {
                    from: 'applications',
                    localField: '_id',
                    foreignField: 'referredBy',
                    as: 'referrals',
                },
            },
            {
                $project: {
                    _id: 1,
                    applicationId: 1,
                    fullName: 1,
                    email: 1,
                    collegeName: 1,
                    city: 1,
                    ambassadorId: 1,
                    referralCode: 1,
                    referralLink: 1,
                    approvedAt: 1,
                    totalReferrals: { $size: '$referrals' },
                    approvedReferrals: {
                        $size: {
                            $filter: {
                                input: '$referrals',
                                as: 'r',
                                cond: { $eq: ['$$r.status', 'Approved'] },
                            },
                        },
                    },
                    pendingReferrals: {
                        $size: {
                            $filter: {
                                input: '$referrals',
                                as: 'r',
                                cond: { $eq: ['$$r.status', 'Pending Review'] },
                            },
                        },
                    },
                },
            },
            {
                $sort: {
                    totalReferrals: -1,
                    approvedAt: -1,
                },
            },
        ]);
        res.json({
            success: true,
            data: ambassadors,
        });
    }
    catch (err) {
        next(err);
    }
});
router.get('/export', (0, auth_1.requireRole)(['super_admin', 'reviewer']), async (req, res, next) => {
    try {
        const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
        const filter = buildApplicationFilter(req.query);
        const applications = await Application_1.Application.find(filter)
            .sort({ createdAt: -1 })
            .select('applicationId fullName email phone city collegeName courseDegree yearOfStudy linkedinUrl approachedBy status source utmCampaign referredByCode ambassadorId referralCode referralLink agreedToTerms consentedToDataProcessing createdAt approvedAt')
            .lean();
        const headers = [
            'Application ID',
            'Full Name',
            'Email Address',
            'Phone / WhatsApp',
            'City',
            'College / Institute',
            'Course / Degree',
            'Current Year of Study',
            'LinkedIn Profile URL',
            'Approached By',
            'Status',
            'Source',
            'Campaign',
            'Referred By Code',
            'Ambassador ID',
            'Referral Code',
            'Referral Link',
            'Agreed to Terms',
            'Data Processing Consent',
            'Submitted At',
            'Approved At',
        ];
        const rows = applications.map((item) => [
            item.applicationId,
            item.fullName,
            item.email,
            item.phone,
            item.city,
            item.collegeName,
            item.courseDegree,
            item.yearOfStudy,
            item.linkedinUrl || '',
            item.approachedBy || '',
            item.status,
            item.source,
            item.utmCampaign || '',
            item.referredByCode || '',
            item.ambassadorId || '',
            item.referralCode || '',
            item.referralLink || '',
            item.agreedToTerms ? 'Yes' : 'No',
            item.consentedToDataProcessing ? 'Yes' : 'No',
            item.createdAt ? new Date(item.createdAt).toISOString() : '',
            item.approvedAt ? new Date(item.approvedAt).toISOString() : '',
        ]);
        await (0, auditService_1.recordAuditLog)({
            req,
            actorId: req.admin.id,
            actorEmail: req.admin.email,
            actorRole: req.admin.role,
            action: 'APPLICATIONS_EXPORTED',
            targetType: 'ApplicationExport',
            targetId: format,
            details: { count: applications.length, format },
        });
        const dateTag = new Date().toISOString().slice(0, 10);
        if (format === 'xlsx') {
            const workbook = new exceljs_1.default.Workbook();
            workbook.creator = 'Campus Ambassador Portal';
            const sheet = workbook.addWorksheet('Applications');
            sheet.addRow(headers);
            sheet.getRow(1).font = { bold: true };
            for (const row of rows) {
                sheet.addRow(row);
            }
            sheet.columns.forEach((col) => {
                col.width = 22;
            });
            const buffer = await workbook.xlsx.writeBuffer();
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            res.setHeader('Content-Disposition', `attachment; filename="campus-ambassadors-${dateTag}.xlsx"`);
            res.send(Buffer.from(buffer));
            return;
        }
        const csvLines = [
            headers.map(escapeCsvCell).join(','),
            ...rows.map((row) => row.map(escapeCsvCell).join(',')),
        ].join('\r\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="campus-ambassadors-${dateTag}.csv"`);
        res.send(csvLines);
    }
    catch (err) {
        next(err);
    }
});
router.get('/config', async (_req, res, next) => {
    try {
        const config = await EventConfig_1.EventConfig.findOne({ configKey: 'primary' }).lean();
        if (!config) {
            throw new errors_1.AppError(404, 'Event configuration not found', 'CONFIG_NOT_FOUND');
        }
        res.json({ success: true, data: config });
    }
    catch (err) {
        next(err);
    }
});
router.put('/config', (0, auth_1.requireRole)(['super_admin']), async (req, res, next) => {
    try {
        const parsed = schemas_1.updateConfigSchema.parse(req.body);
        const config = await EventConfig_1.EventConfig.findOne({ configKey: 'primary' });
        if (!config) {
            throw new errors_1.AppError(404, 'Event configuration not found', 'CONFIG_NOT_FOUND');
        }
        if (parsed.eventName !== undefined)
            config.eventName = parsed.eventName;
        if (parsed.eventSubtitle !== undefined)
            config.eventSubtitle = parsed.eventSubtitle;
        if (parsed.eventDates !== undefined)
            config.eventDates = parsed.eventDates;
        if (parsed.eventLocation !== undefined)
            config.eventLocation = parsed.eventLocation;
        if (parsed.programIntroduction !== undefined)
            config.programIntroduction = parsed.programIntroduction;
        if (parsed.registrationDeadline !== undefined)
            config.registrationDeadline = new Date(parsed.registrationDeadline);
        if (parsed.isRegistrationOpen !== undefined)
            config.isRegistrationOpen = parsed.isRegistrationOpen;
        if (parsed.closedMessage !== undefined)
            config.closedMessage = parsed.closedMessage;
        if (parsed.defaultQrCampaign !== undefined)
            config.defaultQrCampaign = parsed.defaultQrCampaign;
        if (parsed.benefits !== undefined)
            config.benefits = parsed.benefits;
        if (parsed.responsibilities !== undefined)
            config.responsibilities = parsed.responsibilities;
        if (parsed.eligibilityCriteria !== undefined)
            config.eligibilityCriteria = parsed.eligibilityCriteria;
        if (parsed.faqs !== undefined)
            config.faqs = parsed.faqs;
        if (parsed.contact !== undefined)
            config.contact = parsed.contact;
        config.updatedBy = new mongoose_1.Types.ObjectId(req.admin.id);
        await config.save();
        await (0, auditService_1.recordAuditLog)({
            req,
            actorId: req.admin.id,
            actorEmail: req.admin.email,
            actorRole: req.admin.role,
            action: 'EVENT_CONFIG_UPDATED',
            targetType: 'EventConfig',
            targetId: 'primary',
            details: {
                isRegistrationOpen: config.isRegistrationOpen,
                registrationDeadline: config.registrationDeadline,
            },
        });
        res.json({ success: true, data: config });
    }
    catch (err) {
        next(err);
    }
});
router.get('/qr/preview', async (req, res, next) => {
    try {
        const campaign = typeof req.query.campaign === 'string' ? req.query.campaign : undefined;
        const medium = typeof req.query.medium === 'string' ? req.query.medium : undefined;
        const data = await (0, qrService_1.generateQrPreviewData)({ campaign, medium });
        res.json({
            success: true,
            data,
        });
    }
    catch (err) {
        next(err);
    }
});
router.get('/qr/download', async (req, res, next) => {
    try {
        const format = req.query.format === 'svg' ? 'svg' : 'png';
        const campaign = typeof req.query.campaign === 'string' ? req.query.campaign : 'campus_poster_2026';
        const medium = typeof req.query.medium === 'string' ? req.query.medium : 'poster';
        const width = req.query.width ? Number(req.query.width) : 2048;
        const safeCampaign = campaign.replace(/[^a-zA-Z0-9_-]/g, '_') || 'campus_poster';
        await (0, auditService_1.recordAuditLog)({
            req,
            actorId: req.admin.id,
            actorEmail: req.admin.email,
            actorRole: req.admin.role,
            action: 'QR_CODE_DOWNLOADED',
            targetType: 'QRCode',
            targetId: safeCampaign,
            details: { format, width: format === 'png' ? width : 'vector' },
        });
        if (format === 'svg') {
            const { svg } = await (0, qrService_1.generateQrSvg)({ campaign, medium });
            res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="ambassador-qr-${safeCampaign}.svg"`);
            res.send(svg);
            return;
        }
        const { buffer } = await (0, qrService_1.generateHighResQrPng)({ campaign, medium, width });
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Content-Disposition', `attachment; filename="ambassador-qr-${safeCampaign}-${width}px.png"`);
        res.send(buffer);
    }
    catch (err) {
        next(err);
    }
});
router.get('/audit-logs', (0, auth_1.requireRole)(['super_admin']), async (req, res, next) => {
    try {
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 100);
        const skip = (page - 1) * limit;
        const [items, total] = await Promise.all([
            AuditLog_1.AuditLog.find()
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            AuditLog_1.AuditLog.countDocuments(),
        ]);
        res.json({
            success: true,
            data: {
                items,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.max(Math.ceil(total / limit), 1),
                },
            },
        });
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
