"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateCaptchaChallenge = generateCaptchaChallenge;
exports.verifyCaptchaSubmission = verifyCaptchaSubmission;
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
const UsedCaptcha_1 = require("../models/UsedCaptcha");
const errors_1 = require("../utils/errors");
const CAPTCHA_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MIN_HUMAN_SUBMIT_MS = 800; // Minimum plausible time between fetch and submit
function signPayload(data) {
    return crypto_1.default
        .createHmac('sha256', env_1.env.CAPTCHA_SECRET)
        .update(data)
        .digest('base64url');
}
function hashAnswer(nonce, answer) {
    return crypto_1.default
        .createHmac('sha256', env_1.env.CAPTCHA_SECRET)
        .update(`${nonce}:${answer.trim()}`)
        .digest('hex');
}
function generateCaptchaChallenge() {
    const a = crypto_1.default.randomInt(2, 19);
    const b = crypto_1.default.randomInt(2, 15);
    const useSubtraction = a > b && crypto_1.default.randomInt(0, 2) === 1;
    const answer = useSubtraction ? a - b : a + b;
    const question = useSubtraction ? `${a} - ${b}` : `${a} + ${b}`;
    const nonce = crypto_1.default.randomBytes(16).toString('hex');
    const issuedAt = Date.now();
    const expiresAt = issuedAt + CAPTCHA_TTL_MS;
    const payload = {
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
        mode: env_1.env.RECAPTCHA_SECRET_KEY ? 'recaptcha' : 'built_in',
        expiresAt: new Date(expiresAt).toISOString(),
    };
}
async function verifyCaptchaSubmission(params) {
    const { captchaToken, captchaAnswer, honeypot, enforceTimingCheck = true } = params;
    // Honeypot trap: bots often auto-fill hidden fields
    if (honeypot && honeypot.trim().length > 0) {
        throw new errors_1.AppError(400, 'Bot verification failed', 'BOT_DETECTED');
    }
    if (!captchaToken || !captchaAnswer) {
        throw new errors_1.AppError(400, 'Please complete the verification challenge before submitting', 'CAPTCHA_REQUIRED');
    }
    // Optional external Google reCAPTCHA verification if configured
    if (env_1.env.RECAPTCHA_SECRET_KEY && captchaAnswer === '__RECAPTCHA__') {
        const body = new URLSearchParams({
            secret: env_1.env.RECAPTCHA_SECRET_KEY,
            response: captchaToken,
        });
        const response = await fetch('https://www.google.com/recaptcha/api/siteverify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString(),
        });
        const json = (await response.json());
        if (!json.success) {
            throw new errors_1.AppError(400, 'Verification challenge failed', 'CAPTCHA_INVALID');
        }
        return;
    }
    const parts = captchaToken.split('.');
    if (parts.length !== 2) {
        throw new errors_1.AppError(400, 'Verification challenge is invalid', 'CAPTCHA_INVALID');
    }
    const [encoded, signature] = parts;
    const expectedSig = signPayload(encoded);
    const sigBuf = Buffer.from(signature);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length ||
        !crypto_1.default.timingSafeEqual(sigBuf, expectedBuf)) {
        throw new errors_1.AppError(400, 'Verification challenge signature is invalid', 'CAPTCHA_INVALID');
    }
    let payload;
    try {
        payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    }
    catch {
        throw new errors_1.AppError(400, 'Verification challenge could not be parsed', 'CAPTCHA_INVALID');
    }
    const now = Date.now();
    if (now > payload.expiresAt) {
        throw new errors_1.AppError(400, 'Verification challenge expired. Please refresh and try again', 'CAPTCHA_EXPIRED');
    }
    if (enforceTimingCheck &&
        env_1.env.NODE_ENV !== 'test' &&
        now - payload.issuedAt < MIN_HUMAN_SUBMIT_MS) {
        throw new errors_1.AppError(400, 'Submission was too fast. Please try again', 'BOT_DETECTED');
    }
    const expectedHash = hashAnswer(payload.nonce, captchaAnswer);
    if (expectedHash.length !== payload.answerHash.length ||
        !crypto_1.default.timingSafeEqual(Buffer.from(expectedHash), Buffer.from(payload.answerHash))) {
        throw new errors_1.AppError(400, 'Incorrect verification answer. Please try again', 'CAPTCHA_INCORRECT');
    }
    // Enforce single-use nonce to block replay attacks
    const alreadyUsed = await UsedCaptcha_1.UsedCaptcha.findOne({ nonce: payload.nonce });
    if (alreadyUsed) {
        throw new errors_1.AppError(400, 'Verification challenge has already been used. Please request a new one', 'CAPTCHA_REPLAY');
    }
    await UsedCaptcha_1.UsedCaptcha.create({
        nonce: payload.nonce,
        expiresAt: new Date(payload.expiresAt),
    });
}
