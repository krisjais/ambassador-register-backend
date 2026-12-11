"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppError = void 0;
exports.notFoundHandler = notFoundHandler;
exports.errorHandler = errorHandler;
const zod_1 = require("zod");
const env_1 = require("../config/env");
class AppError extends Error {
    statusCode;
    code;
    details;
    constructor(statusCode, message, code = 'BAD_REQUEST', details) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        Object.setPrototypeOf(this, AppError.prototype);
    }
}
exports.AppError = AppError;
function notFoundHandler(_req, _res, next) {
    next(new AppError(404, 'The requested endpoint was not found', 'NOT_FOUND'));
}
function errorHandler(err, _req, res, _next) {
    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            success: false,
            error: {
                code: err.code,
                message: err.message,
                ...(err.details ? { details: err.details } : {}),
            },
        });
        return;
    }
    if (err instanceof zod_1.ZodError) {
        const fieldErrors = {};
        for (const issue of err.issues) {
            const key = issue.path.join('.') || 'body';
            if (!fieldErrors[key]) {
                fieldErrors[key] = [];
            }
            fieldErrors[key].push(issue.message);
        }
        res.status(400).json({
            success: false,
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Please review the highlighted fields and try again',
                details: fieldErrors,
            },
        });
        return;
    }
    if (typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === 11000) {
        const keyPattern = err.keyPattern || {};
        const field = Object.keys(keyPattern)[0] || 'field';
        const message = field === 'email'
            ? 'An application with this email address already exists'
            : field === 'phoneNormalized'
                ? 'An application with this phone or WhatsApp number already exists'
                : 'A record with this unique value already exists';
        res.status(409).json({
            success: false,
            error: {
                code: 'DUPLICATE_ENTRY',
                message,
            },
        });
        return;
    }
    if (typeof err === 'object' &&
        err !== null &&
        'name' in err &&
        (err.name === 'JsonWebTokenError' ||
            err.name === 'TokenExpiredError')) {
        res.status(401).json({
            success: false,
            error: {
                code: 'UNAUTHORIZED',
                message: 'Authentication session is invalid or has expired',
            },
        });
        return;
    }
    if (env_1.env.NODE_ENV !== 'test') {
        console.error('Unhandled server error:', err);
    }
    res.status(500).json({
        success: false,
        error: {
            code: 'INTERNAL_ERROR',
            message: 'An unexpected error occurred while processing your request',
        },
    });
}
