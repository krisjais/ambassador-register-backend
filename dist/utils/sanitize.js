"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sanitizeString = sanitizeString;
exports.sanitizeRichText = sanitizeRichText;
exports.normalizePhone = normalizePhone;
exports.normalizeCollegeName = normalizeCollegeName;
exports.stripMongoOperators = stripMongoOperators;
exports.sanitizeRequestMiddleware = sanitizeRequestMiddleware;
const HTML_TAG_REGEX = /<[^>]*>?/gm;
const CONTROL_CHAR_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
function sanitizeString(value) {
    return value
        .replace(CONTROL_CHAR_REGEX, '')
        .replace(HTML_TAG_REGEX, '')
        .replace(/\s+/g, ' ')
        .trim();
}
function sanitizeRichText(value) {
    return value
        .replace(CONTROL_CHAR_REGEX, '')
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
        .replace(HTML_TAG_REGEX, '')
        .trim();
}
function normalizePhone(phone) {
    const digits = phone.replace(/\D/g, '');
    // If 10+ digits with country code prefix like +91 or 0, keep full digits unless leading 0 on 11-digit local
    if (digits.length === 11 && digits.startsWith('0')) {
        return digits.slice(1);
    }
    return digits;
}
function normalizeCollegeName(name) {
    return sanitizeString(name)
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}
function stripMongoOperators(input) {
    if (Array.isArray(input)) {
        return input.map((item) => stripMongoOperators(item));
    }
    if (input !== null && typeof input === 'object') {
        const clean = {};
        for (const [key, val] of Object.entries(input)) {
            if (key.startsWith('$') || key.includes('.')) {
                continue;
            }
            if (typeof val === 'string') {
                clean[key] = val.replace(CONTROL_CHAR_REGEX, '').trim();
            }
            else {
                clean[key] = stripMongoOperators(val);
            }
        }
        return clean;
    }
    return input;
}
function sanitizeRequestMiddleware(req, _res, next) {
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
