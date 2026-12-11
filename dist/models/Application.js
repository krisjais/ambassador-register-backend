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
exports.Application = exports.APPLICATION_STATUSES = exports.YEAR_OF_STUDY_OPTIONS = void 0;
const mongoose_1 = __importStar(require("mongoose"));
exports.YEAR_OF_STUDY_OPTIONS = [
    'First Year',
    'Second Year',
    'Third Year',
    'Fourth Year',
    'Postgraduate',
    'Other',
];
exports.APPLICATION_STATUSES = [
    'Pending Review',
    'Approved',
    'Rejected',
];
const applicationSchema = new mongoose_1.Schema({
    applicationId: {
        type: String,
        required: true,
        unique: true,
        trim: true,
    },
    fullName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 120,
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        maxlength: 180,
    },
    phone: {
        type: String,
        required: true,
        trim: true,
        maxlength: 30,
    },
    phoneNormalized: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        maxlength: 20,
    },
    city: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100,
    },
    collegeName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 180,
    },
    collegeNormalized: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        maxlength: 180,
    },
    courseDegree: {
        type: String,
        required: true,
        trim: true,
        maxlength: 140,
    },
    yearOfStudy: {
        type: String,
        enum: exports.YEAR_OF_STUDY_OPTIONS,
        required: true,
    },
    linkedinUrl: {
        type: String,
        trim: true,
        maxlength: 300,
    },
    approachedBy: {
        type: String,
        trim: true,
        maxlength: 120,
    },
    agreedToTerms: {
        type: Boolean,
        required: true,
    },
    consentedToDataProcessing: {
        type: Boolean,
        required: true,
    },
    consentTimestamp: {
        type: Date,
        required: true,
        default: Date.now,
    },
    status: {
        type: String,
        enum: exports.APPLICATION_STATUSES,
        required: true,
        default: 'Pending Review',
    },
    source: {
        type: String,
        enum: ['qr', 'referral', 'direct'],
        required: true,
        default: 'direct',
    },
    utmSource: {
        type: String,
        trim: true,
        maxlength: 80,
    },
    utmMedium: {
        type: String,
        trim: true,
        maxlength: 80,
    },
    utmCampaign: {
        type: String,
        trim: true,
        maxlength: 100,
    },
    referredBy: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'Application',
        default: null,
    },
    referredByCode: {
        type: String,
        trim: true,
        maxlength: 40,
    },
    ambassadorId: {
        type: String,
        unique: true,
        sparse: true,
        trim: true,
    },
    referralCode: {
        type: String,
        unique: true,
        sparse: true,
        trim: true,
    },
    referralLink: {
        type: String,
        trim: true,
    },
    approvedAt: {
        type: Date,
        default: null,
    },
    rejectedAt: {
        type: Date,
        default: null,
    },
    reviewedBy: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'AdminUser',
        default: null,
    },
    reviewNote: {
        type: String,
        trim: true,
        maxlength: 400,
    },
    confirmationEmailSent: {
        type: Boolean,
        default: false,
    },
    approvalEmailSent: {
        type: Boolean,
        default: false,
    },
    lastEmailError: {
        type: String,
        trim: true,
        maxlength: 400,
    },
}, {
    timestamps: true,
    strict: 'throw',
});
applicationSchema.index({ status: 1, createdAt: -1 });
applicationSchema.index({ source: 1 });
applicationSchema.index({ collegeNormalized: 1 });
applicationSchema.index({ referredBy: 1 });
applicationSchema.index({ createdAt: -1 });
exports.Application = mongoose_1.default.models.Application ||
    mongoose_1.default.model('Application', applicationSchema);
