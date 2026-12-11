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
    PUBLIC_APP_URL: zod_1.z
        .string()
        .url()
        .default('https://ambassador.nexcoreinstitute.org'),
    CORS_ORIGIN: zod_1.z
        .string()
        .default('http://localhost:3000,https://ambassador.nexcoreinstitute.org,https://ambassador-register-frontend.vercel.app'),
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    process.exit(1);
}
const publicAppUrl = parsed.data.PUBLIC_APP_URL.replace(/\/+$/, '');
const corsOrigins = Array.from(new Set([
    ...parsed.data.CORS_ORIGIN.split(',').map((origin) => origin.trim().replace(/\/+$/, '')),
    publicAppUrl,
].filter(Boolean)));
exports.env = {
    ...parsed.data,
    corsOrigins,
    publicAppUrl,
};
