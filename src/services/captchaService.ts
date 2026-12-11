import crypto from 'crypto';
import { env } from '../config/env';
import { UsedCaptcha } from '../models/UsedCaptcha';
import { AppError } from '../utils/errors';

interface CaptchaTokenPayload {
  nonce: string;
  answerHash: string;
  issuedAt: number;
  expiresAt: number;
}

const CAPTCHA_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MIN_HUMAN_SUBMIT_MS = 800; // Minimum plausible time between fetch and submit

function signPayload(data: string): string {
  return crypto
    .createHmac('sha256', env.CAPTCHA_SECRET)
    .update(data)
    .digest('base64url');
}

function hashAnswer(nonce: string, answer: string): string {
  return crypto
    .createHmac('sha256', env.CAPTCHA_SECRET)
    .update(`${nonce}:${answer.trim()}`)
    .digest('hex');
}

export function generateCaptchaChallenge(): {
  token: string;
  question: string;
  mode: 'built_in' | 'recaptcha';
  expiresAt: string;
} {
  const a = crypto.randomInt(2, 19);
  const b = crypto.randomInt(2, 15);
  const useSubtraction = a > b && crypto.randomInt(0, 2) === 1;
  const answer = useSubtraction ? a - b : a + b;
  const question = useSubtraction ? `${a} - ${b}` : `${a} + ${b}`;

  const nonce = crypto.randomBytes(16).toString('hex');
  const issuedAt = Date.now();
  const expiresAt = issuedAt + CAPTCHA_TTL_MS;

  const payload: CaptchaTokenPayload = {
    nonce,
    answerHash: hashAnswer(nonce, String(answer)),
    issuedAt,
    expiresAt,
  };

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(encoded);

  return {
    token: `${encoded}.${signature}`,
    question: `Verify you are human: what is ${question}?`,
    mode: env.RECAPTCHA_SECRET_KEY ? 'recaptcha' : 'built_in',
    expiresAt: new Date(expiresAt).toISOString(),
  };
}

export async function verifyCaptchaSubmission(params: {
  captchaToken?: string;
  captchaAnswer?: string;
  honeypot?: string;
  enforceTimingCheck?: boolean;
}): Promise<void> {
  const { captchaToken, captchaAnswer, honeypot, enforceTimingCheck = true } = params;

  // Honeypot trap: bots often auto-fill hidden fields
  if (honeypot && honeypot.trim().length > 0) {
    throw new AppError(400, 'Bot verification failed', 'BOT_DETECTED');
  }

  if (!captchaToken || !captchaAnswer) {
    throw new AppError(
      400,
      'Please complete the verification challenge before submitting',
      'CAPTCHA_REQUIRED'
    );
  }

  // Optional external Google reCAPTCHA verification if configured
  if (env.RECAPTCHA_SECRET_KEY && captchaAnswer === '__RECAPTCHA__') {
    const body = new URLSearchParams({
      secret: env.RECAPTCHA_SECRET_KEY,
      response: captchaToken,
    });
    const response = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const json = (await response.json()) as { success?: boolean };
    if (!json.success) {
      throw new AppError(400, 'Verification challenge failed', 'CAPTCHA_INVALID');
    }
    return;
  }

  const parts = captchaToken.split('.');
  if (parts.length !== 2) {
    throw new AppError(400, 'Verification challenge is invalid', 'CAPTCHA_INVALID');
  }

  const [encoded, signature] = parts;
  const expectedSig = signPayload(encoded);
  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);

  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    throw new AppError(400, 'Verification challenge signature is invalid', 'CAPTCHA_INVALID');
  }

  let payload: CaptchaTokenPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    throw new AppError(400, 'Verification challenge could not be parsed', 'CAPTCHA_INVALID');
  }

  const now = Date.now();
  if (now > payload.expiresAt) {
    throw new AppError(
      400,
      'Verification challenge expired. Please refresh and try again',
      'CAPTCHA_EXPIRED'
    );
  }

  if (
    enforceTimingCheck &&
    env.NODE_ENV !== 'test' &&
    now - payload.issuedAt < MIN_HUMAN_SUBMIT_MS
  ) {
    throw new AppError(400, 'Submission was too fast. Please try again', 'BOT_DETECTED');
  }

  const expectedHash = hashAnswer(payload.nonce, captchaAnswer);
  if (
    expectedHash.length !== payload.answerHash.length ||
    !crypto.timingSafeEqual(Buffer.from(expectedHash), Buffer.from(payload.answerHash))
  ) {
    throw new AppError(
      400,
      'Incorrect verification answer. Please try again',
      'CAPTCHA_INCORRECT'
    );
  }

  // Enforce single-use nonce to block replay attacks
  const alreadyUsed = await UsedCaptcha.findOne({ nonce: payload.nonce });
  if (alreadyUsed) {
    throw new AppError(
      400,
      'Verification challenge has already been used. Please request a new one',
      'CAPTCHA_REPLAY'
    );
  }

  await UsedCaptcha.create({
    nonce: payload.nonce,
    expiresAt: new Date(payload.expiresAt),
  });
}
