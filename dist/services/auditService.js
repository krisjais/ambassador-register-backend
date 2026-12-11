"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordAuditLog = recordAuditLog;
const AuditLog_1 = require("../models/AuditLog");
async function recordAuditLog(params) {
    try {
        const forwarded = params.req.headers['x-forwarded-for'];
        const ipAddress = typeof forwarded === 'string'
            ? forwarded.split(',')[0].trim()
            : params.req.ip || '';
        const userAgent = String(params.req.headers['user-agent'] || '').slice(0, 240);
        await AuditLog_1.AuditLog.create({
            actorId: params.actorId,
            actorEmail: params.actorEmail,
            actorRole: params.actorRole,
            action: params.action,
            targetType: params.targetType,
            targetId: params.targetId,
            details: params.details || {},
            ipAddress,
            userAgent,
        });
    }
    catch (err) {
        console.error('Failed to write audit log:', err);
    }
}
