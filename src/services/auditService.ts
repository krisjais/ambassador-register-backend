import { Request } from 'express';
import { Types } from 'mongoose';
import { AdminRole } from '../models/AdminUser';
import { AuditLog } from '../models/AuditLog';

export async function recordAuditLog(params: {
  req: Request;
  actorId: Types.ObjectId | string | null;
  actorEmail: string;
  actorRole: AdminRole | string;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    const forwarded = params.req.headers['x-forwarded-for'];
    const ipAddress =
      typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : params.req.ip || '';
    const userAgent = String(params.req.headers['user-agent'] || '').slice(0, 240);

    await AuditLog.create({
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
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}
