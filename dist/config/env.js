"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const zod_1 = require("zod");
dotenv_1.default.config();
const envSchema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(['development', 'test', 'production']).default('development'),
    PORT: zod_1.z.coerce.number().int().positive().default(5000),
    MONGODB_URI: zod_1.z
        .string()
        .min(1)
        .default('mongodb://127.0.0.1:27017/campus_ambassador_portal'),
    JWT_SECRET: zod_1.z
        .string()
        .min(16, 'JWT_SECRET must be at least 16 characters')
        .default('dev_jwt_secret_change_in_production_32chars'),
    JWT_EXPIRES_IN: zod_1.z.string().default('8h'),
    CAPTCHA_SECRET: zod_1.z
        .string()
        .min(16, 'CAPTCHA_SECRET must be at least 16 characters')
        .default('dev_captcha_secret_change_in_prod_32chars'),
    RECAPTCHA_SECRET_KEY: zod_1.z.string().optional().default(''),
    PUBLIC_APP_URL: zod_1.z
        .string()
        .url()
        .default('https://ambassadors.meridiansummit.org'),
    CORS_ORIGIN: zod_1.z
        .string()
        .default('http://localhost:3000,https://ambassadors.meridiansummit.org'),
    SMTP_HOST: zod_1.z.string().optional().default(''),
    SMTP_PORT: zod_1.z.coerce.number().int().positive().default(587),
    SMTP_SECURE: zod_1.z
        .string()
        .optional()
        .transform((v) => v === 'true'),
    SMTP_USER: zod_1.z.string().optional().default(''),
    SMTP_PASS: zod_1.z.string().optional().default(''),
    EMAIL_FROM: zod_1.z
        .string()
        .default('Meridian Summit Campus Program <campus@meridiansummit.org>'),
    DEFAULT_ADMIN_EMAIL: zod_1.z.string().email().default('admin@meridiansummit.org'),
    DEFAULT_ADMIN_PASSWORD: zod_1.z.string().min(8).default('MeridianAdmin!2026'),
    DEFAULT_ADMIN_NAME: zod_1.z.string().default('Program Director'),
    DEFAULT_REVIEWER_EMAIL: zod_1.z.string().email().default('reviewer@meridiansummit.org'),
    DEFAULT_REVIEWER_PASSWORD: zod_1.z.string().min(8).default('MeridianReview!2026'),
    DEFAULT_REVIEWER_NAME: zod_1.z.string().default('Admissions Reviewer'),
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    process.exit(1);
}
exports.env = {
    ...parsed.data,
    corsOrigins: parsed.data.CORS_ORIGIN.split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    publicAppUrl: parsed.data.PUBLIC_APP_URL.replace(/\/+$/, ''),
};
