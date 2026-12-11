"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const env_1 = require("../config/env");
const seedService_1 = require("../services/seedService");
async function runSeed() {
    try {
        await mongoose_1.default.connect(env_1.env.MONGODB_URI);
        await (0, seedService_1.ensureDefaultSeedData)();
        console.log('Seed completed successfully.');
        await mongoose_1.default.disconnect();
        process.exit(0);
    }
    catch (err) {
        console.error('Seed failed:', err);
        process.exit(1);
    }
}
runSeed();
