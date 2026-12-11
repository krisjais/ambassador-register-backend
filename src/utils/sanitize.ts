import { NextFunction, Request, Response } from 'express';

const HTML_TAG_REGEX = /<[^>]*>?/gm;
const CONTROL_CHAR_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function sanitizeString(value: string): string {
  return value
    .replace(CONTROL_CHAR_REGEX, '')
    .replace(HTML_TAG_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeRichText(value: string): string {
  return value
    .replace(CONTROL_CHAR_REGEX, '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(HTML_TAG_REGEX, '')
    .trim();
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  // If 10+ digits with country code prefix like +91 or 0, keep full digits unless leading 0 on 11-digit local
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function normalizeCollegeName(name: string): string {
  return sanitizeString(name)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripMongoOperators<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripMongoOperators(item)) as unknown as T;
  }
  if (input !== null && typeof input === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      if (typeof val === 'string') {
        clean[key] = val.replace(CONTROL_CHAR_REGEX, '').trim();
      } else {
        clean[key] = stripMongoOperators(val);
      }
    }
    return clean as T;
  }
  return input;
}

export function sanitizeRequestMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (req.body && typeof req.body === 'object') {
    req.body = stripMongoOperators(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    for (const key of Object.keys(req.query)) {
      if (key.startsWith('$') || key.includes('.')) {
        delete req.query[key];
      }
    }
  }
  next();
}
