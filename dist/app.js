"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const cors_1 = __importDefault(require("cors"));
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const env_1 = require("./config/env");
const rateLimiters_1 = require("./middleware/rateLimiters");
const adminRoutes_1 = __importDefault(require("./routes/adminRoutes"));
const authRoutes_1 = __importDefault(require("./routes/authRoutes"));
const publicRoutes_1 = __importDefault(require("./routes/publicRoutes"));
const registrationRoutes_1 = __importDefault(require("./routes/registrationRoutes"));
const errors_1 = require("./utils/errors");
const sanitize_1 = require("./utils/sanitize");
function normalizeOrigin(origin) {
    return origin.trim().replace(/\/+$/, '');
}
function createApp() {
    const app = (0, express_1.default)();
    app.set('trust proxy', 1);
    app.use((0, helmet_1.default)({
        crossOriginResourcePolicy: { policy: 'cross-origin' },
    }));
    app.use((0, cors_1.default)({
        origin: (origin, callback) => {
            if (!origin) {
                callback(null, true);
                return;
            }
            if (env_1.env.corsOrigins.includes(normalizeOrigin(origin))) {
                callback(null, true);
                return;
            }
            callback(new Error(`CORS origin not allowed: ${origin}`));
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
    }));
    app.use(express_1.default.json({ limit: '64kb' }));
    app.use(express_1.default.urlencoded({ extended: false, limit: '64kb' }));
    app.use((0, cookie_parser_1.default)());
    app.use(sanitize_1.sanitizeRequestMiddleware);
    app.use('/api', rateLimiters_1.generalApiLimiter);
    app.get('/', (_req, res) => {
        res.json({
            success: true,
            data: {
                service: 'campus-ambassador-api',
                status: 'ok',
            },
        });
    });
    app.get('/api/health', (_req, res) => {
        res.json({
            success: true,
            data: {
                status: 'ok',
                timestamp: new Date().toISOString(),
            },
        });
    });
    app.use('/api/public', publicRoutes_1.default);
    app.use('/api/registrations', registrationRoutes_1.default);
    app.use('/api/auth', authRoutes_1.default);
    app.use('/api/admin', adminRoutes_1.default);
    app.use(errors_1.notFoundHandler);
    app.use(errors_1.errorHandler);
    return app;
}
