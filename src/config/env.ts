import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z
    .string()
    .min(1)
    .default('mongodb://127.0.0.1:27017/campus_ambassador_portal'),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters')
    .default('dev_jwt_secret_change_in_production_32chars'),
  JWT_EXPIRES_IN: z.string().default('8h'),
  CAPTCHA_SECRET: z
    .string()
    .min(16, 'CAPTCHA_SECRET must be at least 16 characters')
    .default('dev_captcha_secret_change_in_prod_32chars'),
  RECAPTCHA_SECRET_KEY: z.string().optional().default(''),
  PUBLIC_APP_URL: z
    .string()
    .url()
    .default('https://ambassadors.meridiansummit.org'),
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:3000,https://ambassadors.meridiansummit.org'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  EMAIL_FROM: z
    .string()
    .default('Meridian Summit Campus Program <campus@meridiansummit.org>'),
  DEFAULT_ADMIN_EMAIL: z.string().email().default('admin@meridiansummit.org'),
  DEFAULT_ADMIN_PASSWORD: z.string().min(8).default('MeridianAdmin!2026'),
  DEFAULT_ADMIN_NAME: z.string().default('Program Director'),
  DEFAULT_REVIEWER_EMAIL: z.string().email().default('reviewer@meridiansummit.org'),
  DEFAULT_REVIEWER_PASSWORD: z.string().min(8).default('MeridianReview!2026'),
  DEFAULT_REVIEWER_NAME: z.string().default('Admissions Reviewer'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  publicAppUrl: parsed.data.PUBLIC_APP_URL.replace(/\/+$/, ''),
};
