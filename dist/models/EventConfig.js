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
exports.EventConfig = exports.DEFAULT_REGISTRATION_FIELDS = exports.FORM_FIELD_TYPES = void 0;
const mongoose_1 = __importStar(require("mongoose"));
exports.FORM_FIELD_TYPES = [
    'text',
    'textarea',
    'email',
    'tel',
    'url',
    'number',
    'select',
];
exports.DEFAULT_REGISTRATION_FIELDS = [
    {
        key: 'fullName',
        label: 'Full Name',
        type: 'text',
        placeholder: 'Riya Kulkarni',
        required: true,
        enabled: true,
        isBuiltIn: true,
    },
    {
        key: 'email',
        label: 'Email Address',
        type: 'email',
        placeholder: 'riya@college.edu',
        required: true,
        enabled: true,
        isBuiltIn: true,
    },
    {
        key: 'phone',
        label: 'Phone / WhatsApp Number',
        type: 'tel',
        placeholder: '+91 98201 44510',
        required: true,
        enabled: true,
        isBuiltIn: true,
    },
    {
        key: 'city',
        label: 'City',
        type: 'text',
        placeholder: 'Mumbai',
        required: true,
        enabled: true,
        isBuiltIn: true,
    },
    {
        key: 'collegeName',
        label: 'College / Institute Name',
        type: 'text',
        placeholder: 'Indian Institute of Technology Bombay',
        required: true,
        enabled: true,
        isBuiltIn: true,
    },
    {
        key: 'courseDegree',
        label: 'Course / Degree',
        type: 'text',
        placeholder: 'B.Tech Computer Science',
        required: true,
        enabled: true,
        isBuiltIn: true,
    },
    {
        key: 'yearOfStudy',
        label: 'Current Year of Study',
        type: 'select',
        placeholder: 'Select year',
        required: true,
        enabled: true,
        isBuiltIn: true,
        options: [
            'First Year',
            'Second Year',
            'Third Year',
            'Fourth Year',
            'Postgraduate',
            'Other',
        ],
    },
    {
        key: 'linkedinUrl',
        label: 'LinkedIn Profile URL',
        type: 'url',
        placeholder: 'https://www.linkedin.com/in/your-profile',
        required: false,
        enabled: true,
        isBuiltIn: true,
    },
    {
        key: 'approachedBy',
        label: 'Approached By',
        type: 'text',
        placeholder: 'Name of the person who approached you',
        required: false,
        enabled: true,
        isBuiltIn: true,
    },
];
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
    registrationFields: {
        type: [
            {
                key: { type: String, required: true, trim: true, maxlength: 60 },
                label: { type: String, required: true, trim: true, maxlength: 120 },
                type: {
                    type: String,
                    enum: exports.FORM_FIELD_TYPES,
                    required: true,
                    default: 'text',
                },
                placeholder: { type: String, trim: true, maxlength: 160, default: '' },
                required: { type: Boolean, required: true, default: false },
                enabled: { type: Boolean, required: true, default: true },
                isBuiltIn: { type: Boolean, required: true, default: false },
                options: [{ type: String, trim: true, maxlength: 120 }],
            },
        ],
        default: () => exports.DEFAULT_REGISTRATION_FIELDS,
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
