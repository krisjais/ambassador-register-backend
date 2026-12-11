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
  PUBLIC_APP_URL: z
    .string()
    .url()
    .default('https://ambassador.nexcoreinstitute.org'),
  CORS_ORIGIN: z
    .string()
    .default(
      'http://localhost:3000,https://ambassador.nexcoreinstitute.org,https://ambassador-register-frontend.vercel.app'
    ),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const publicAppUrl = parsed.data.PUBLIC_APP_URL.replace(/\/+$/, '');
const corsOrigins = Array.from(
  new Set(
    [
      ...parsed.data.CORS_ORIGIN.split(',').map((origin) =>
        origin.trim().replace(/\/+$/, '')
      ),
      publicAppUrl,
    ].filter(Boolean)
  )
);

export const env = {
  ...parsed.data,
  corsOrigins,
  publicAppUrl,
};
