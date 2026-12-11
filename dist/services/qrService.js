"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildRegistrationQrUrl = buildRegistrationQrUrl;
exports.generateQrPreviewData = generateQrPreviewData;
exports.generateHighResQrPng = generateHighResQrPng;
exports.generateQrSvg = generateQrSvg;
const qrcode_1 = __importDefault(require("qrcode"));
const env_1 = require("../config/env");
const sanitize_1 = require("../utils/sanitize");
function buildRegistrationQrUrl(options = {}) {
    const campaign = (0, sanitize_1.sanitizeString)(options.campaign || 'campus_poster_2026').replace(/[^a-zA-Z0-9_-]/g, '_') || 'campus_poster_2026';
    const medium = (0, sanitize_1.sanitizeString)(options.medium || 'poster').replace(/[^a-zA-Z0-9_-]/g, '_') ||
        'poster';
    const url = new URL(`${env_1.env.publicAppUrl}/register`);
    url.searchParams.set('source', 'qr');
    url.searchParams.set('utm_source', 'qr');
    url.searchParams.set('utm_medium', medium);
    url.searchParams.set('utm_campaign', campaign);
    return url.toString();
}
async function generateQrPreviewData(options = {}) {
    const targetUrl = buildRegistrationQrUrl(options);
    const [svg, pngDataUrl] = await Promise.all([
        qrcode_1.default.toString(targetUrl, {
            type: 'svg',
            errorCorrectionLevel: 'H',
            margin: 2,
            color: {
                dark: '#0f1f3d',
                light: '#ffffff',
            },
        }),
        qrcode_1.default.toDataURL(targetUrl, {
            errorCorrectionLevel: 'H',
            width: 640,
            margin: 2,
            color: {
                dark: '#0f1f3d',
                light: '#ffffff',
            },
        }),
    ]);
    return { targetUrl, svg, pngDataUrl };
}
async function generateHighResQrPng(options = {}) {
    const targetUrl = buildRegistrationQrUrl(options);
    const width = Math.min(Math.max(options.width || 2048, 512), 4096);
    const buffer = await qrcode_1.default.toBuffer(targetUrl, {
        type: 'png',
        errorCorrectionLevel: 'H',
        width,
        margin: 3,
        color: {
            dark: '#0f1f3d',
            light: '#ffffff',
        },
    });
    return { buffer, targetUrl };
}
async function generateQrSvg(options = {}) {
    const targetUrl = buildRegistrationQrUrl(options);
    const svg = await qrcode_1.default.toString(targetUrl, {
        type: 'svg',
        errorCorrectionLevel: 'H',
        margin: 3,
        color: {
            dark: '#0f1f3d',
            light: '#ffffff',
        },
    });
    return { svg, targetUrl };
}
