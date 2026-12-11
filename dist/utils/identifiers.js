"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateUniqueApplicationId = generateUniqueApplicationId;
exports.generateUniqueAmbassadorCredentials = generateUniqueAmbassadorCredentials;
const crypto_1 = __importDefault(require("crypto"));
const Application_1 = require("../models/Application");
const ALPHANUMERIC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function randomChars(length) {
    const bytes = crypto_1.default.randomBytes(length);
    let out = '';
    for (let i = 0; i < length; i += 1) {
        out += ALPHANUMERIC[bytes[i] % ALPHANUMERIC.length];
    }
    return out;
}
async function generateUniqueApplicationId() {
    const year = new Date().getFullYear();
    for (let attempt = 0; attempt < 10; attempt += 1) {
        const candidate = `APP-${year}-${randomChars(6)}`;
        const existing = await Application_1.Application.exists({ applicationId: candidate });
        if (!existing) {
            return candidate;
        }
    }
    return `APP-${year}-${crypto_1.default.randomBytes(4).toString('hex').toUpperCase()}`;
}
async function generateUniqueAmbassadorCredentials() {
    const year = new Date().getFullYear();
    let ambassadorId = '';
    let referralCode = '';
    for (let attempt = 0; attempt < 10; attempt += 1) {
        const candidate = `AMB-${year}-${randomChars(4)}`;
        const existing = await Application_1.Application.exists({ ambassadorId: candidate });
        if (!existing) {
            ambassadorId = candidate;
            break;
        }
    }
    for (let attempt = 0; attempt < 10; attempt += 1) {
        const candidate = `CA${randomChars(6)}`;
        const existing = await Application_1.Application.exists({ referralCode: candidate });
        if (!existing) {
            referralCode = candidate;
            break;
        }
    }
    if (!ambassadorId) {
        ambassadorId = `AMB-${year}-${crypto_1.default.randomBytes(3).toString('hex').toUpperCase()}`;
    }
    if (!referralCode) {
        referralCode = `CA${crypto_1.default.randomBytes(4).toString('hex').toUpperCase()}`;
    }
    return { ambassadorId, referralCode };
}
