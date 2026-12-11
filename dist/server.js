"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const app_1 = require("./app");
const env_1 = require("./config/env");
const seedService_1 = require("./services/seedService");
async function startServer() {
    try {
        await mongoose_1.default.connect(env_1.env.MONGODB_URI);
        console.log('Connected to MongoDB');
        await (0, seedService_1.ensureDefaultSeedData)();
        console.log('Default configuration and admin accounts verified');
        const app = (0, app_1.createApp)();
        app.listen(env_1.env.PORT, () => {
            console.log(`Campus Ambassador API listening on port ${env_1.env.PORT}`);
        });
    }
    catch (err) {
        console.error('Failed to start backend server:', err);
        process.exit(1);
    }
}
startServer();
