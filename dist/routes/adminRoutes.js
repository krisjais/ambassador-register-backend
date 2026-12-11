"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const exceljs_1 = __importDefault(require("exceljs"));
const express_1 = require("express");
const mongoose_1 = require("mongoose");
const auth_1 = require("../middleware/auth");
const Application_1 = require("../models/Application");
const AuditLog_1 = require("../models/AuditLog");
const EventConfig_1 = require("../models/EventConfig");
const auditService_1 = require("../services/auditService");
const qrService_1 = require("../services/qrService");
const errors_1 = require("../utils/errors");
const sanitize_1 = require("../utils/sanitize");
const schemas_1 = require("../validators/schemas");
const router = (0, express_1.Router)();
router.use(auth_1.requireAdminAuth);
function escapeRegex(input) {
    return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function buildApplicationFilter(query) {
    const filter = {};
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
                    qrRegistrations: {
                        $sum: { $cond: [{ $eq: ['$source', 'qr'] }, 1, 0] },
                    },
                    directRegistrations: {
                        $sum: { $cond: [{ $eq: ['$source', 'direct'] }, 1, 0] },
                    },
                    colleges: { $addToSet: '$collegeNormalized' },
                },
            },
            {
                $project: {
                    _id: 0,
                    totalApplications: 1,
                    qrRegistrations: 1,
                    directRegistrations: 1,
                    participatingColleges: { $size: '$colleges' },
                },
            },
        ]);
        res.json({
            success: true,
            data: summary || {
                totalApplications: 0,
                participatingColleges: 0,
                qrRegistrations: 0,
                directRegistrations: 0,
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
                .select('applicationId fullName email phone city collegeName courseDegree yearOfStudy linkedinUrl approachedBy customFields agreedToTerms consentedToDataProcessing source utmSource utmMedium utmCampaign referredByCode createdAt updatedAt')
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
        res.json({
            success: true,
            data: {
                application,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.delete('/applications/:id', (0, auth_1.requireRole)(['super_admin']), async (req, res, next) => {
    try {
        const idOrCode = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const application = await findApplicationByIdOrCode(idOrCode).lean();
        if (!application) {
            throw new errors_1.AppError(404, 'Application not found', 'APPLICATION_NOT_FOUND');
        }
        await Application_1.Application.deleteOne({ _id: application._id });
        await (0, auditService_1.recordAuditLog)({
            req,
            actorId: req.admin.id,
            actorEmail: req.admin.email,
            actorRole: req.admin.role,
            action: 'APPLICATION_DELETED',
            targetType: 'Application',
            targetId: application.applicationId,
            details: {
                fullName: application.fullName || null,
                email: application.email || null,
            },
        });
        res.json({
            success: true,
            data: {
                deletedId: application.applicationId,
            },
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
        const [applications, config] = await Promise.all([
            Application_1.Application.find(filter)
                .sort({ createdAt: -1 })
                .select('applicationId fullName email phone city collegeName courseDegree yearOfStudy linkedinUrl approachedBy customFields source utmCampaign referredByCode agreedToTerms consentedToDataProcessing createdAt')
                .lean(),
            EventConfig_1.EventConfig.findOne({ configKey: 'primary' })
                .select('registrationFields')
                .lean(),
        ]);
        const customFieldDefs = (config?.registrationFields && config.registrationFields.length > 0
            ? config.registrationFields
            : EventConfig_1.DEFAULT_REGISTRATION_FIELDS).filter((field) => !field.isBuiltIn);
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
            ...customFieldDefs.map((field) => field.label),
            'Source',
            'Campaign',
            'Referred By Code',
            'Agreed to Terms',
            'Data Processing Consent',
            'Submitted At',
        ];
        const rows = applications.map((item) => [
            item.applicationId,
            item.fullName || '',
            item.email || '',
            item.phone || '',
            item.city || '',
            item.collegeName || '',
            item.courseDegree || '',
            item.yearOfStudy || '',
            item.linkedinUrl || '',
            item.approachedBy || '',
            ...customFieldDefs.map((field) => item.customFields?.[field.key] || ''),
            item.source,
            item.utmCampaign || '',
            item.referredByCode || '',
            item.agreedToTerms ? 'Yes' : 'No',
            item.consentedToDataProcessing ? 'Yes' : 'No',
            item.createdAt ? new Date(item.createdAt).toISOString() : '',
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
        res.json({
            success: true,
            data: {
                ...config,
                registrationFields: config.registrationFields && config.registrationFields.length > 0
                    ? config.registrationFields
                    : EventConfig_1.DEFAULT_REGISTRATION_FIELDS,
            },
        });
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
        if (parsed.registrationFields !== undefined) {
            const seenKeys = new Set();
            for (const field of parsed.registrationFields) {
                if (seenKeys.has(field.key)) {
                    throw new errors_1.AppError(400, `Duplicate form field key '${field.key}'`, 'VALIDATION_ERROR');
                }
                seenKeys.add(field.key);
            }
            config.registrationFields = parsed.registrationFields;
        }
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
