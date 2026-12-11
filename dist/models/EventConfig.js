"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventConfig = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const eventConfigSchema = new mongoose_1.Schema({
    configKey: {
        type: String,
        required: true,
        unique: true,
        default: 'primary',
    },
    eventName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 120,
    },
    eventSubtitle: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200,
    },
    eventDates: {
        type: String,
        required: true,
        trim: true,
        maxlength: 120,
    },
    eventLocation: {
        type: String,
        required: true,
        trim: true,
        maxlength: 160,
    },
    programIntroduction: {
        type: String,
        required: true,
        trim: true,
        maxlength: 1200,
    },
    registrationDeadline: {
        type: Date,
        required: true,
    },
    isRegistrationOpen: {
        type: Boolean,
        required: true,
        default: true,
    },
    closedMessage: {
        type: String,
        required: true,
        trim: true,
        maxlength: 400,
    },
    defaultQrCampaign: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80,
        default: 'campus_poster_2026',
    },
    benefits: [
        {
            title: { type: String, required: true, trim: true, maxlength: 100 },
            description: { type: String, required: true, trim: true, maxlength: 300 },
        },
    ],
    responsibilities: [{ type: String, required: true, trim: true, maxlength: 260 }],
    eligibilityCriteria: [{ type: String, required: true, trim: true, maxlength: 260 }],
    faqs: [
        {
            question: { type: String, required: true, trim: true, maxlength: 240 },
            answer: { type: String, required: true, trim: true, maxlength: 600 },
        },
    ],
    contact: {
        email: { type: String, required: true, trim: true },
        phone: { type: String, required: true, trim: true },
        officeHours: { type: String, required: true, trim: true },
        coordinatorName: { type: String, required: true, trim: true },
    },
    updatedBy: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'AdminUser',
        default: null,
    },
}, {
    timestamps: true,
});
exports.EventConfig = mongoose_1.default.models.EventConfig ||
    mongoose_1.default.model('EventConfig', eventConfigSchema);
