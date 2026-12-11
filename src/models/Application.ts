import mongoose, { Document, Model, Schema } from 'mongoose';

export const YEAR_OF_STUDY_OPTIONS = [
  'First Year',
  'Second Year',
  'Third Year',
  'Fourth Year',
  'Postgraduate',
  'Other',
] as const;

export type YearOfStudy = (typeof YEAR_OF_STUDY_OPTIONS)[number];

export const APPLICATION_STATUSES = [
  'Pending Review',
  'Approved',
  'Rejected',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export type RegistrationSource = 'qr' | 'referral' | 'direct';

export interface IApplication extends Document {
  applicationId: string;
  fullName: string;
  email: string;
  phone: string;
  phoneNormalized: string;
  city: string;
  collegeName: string;
  collegeNormalized: string;
  courseDegree: string;
  yearOfStudy: YearOfStudy;
  linkedinUrl?: string;
  approachedBy?: string;
  agreedToTerms: boolean;
  consentedToDataProcessing: boolean;
  consentTimestamp: Date;
  status: ApplicationStatus;
  source: RegistrationSource;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  referredBy: mongoose.Types.ObjectId | null;
  referredByCode?: string;
  ambassadorId?: string;
  referralCode?: string;
  referralLink?: string;
  approvedAt: Date | null;
  rejectedAt: Date | null;
  reviewedBy: mongoose.Types.ObjectId | null;
  reviewNote?: string;
  confirmationEmailSent: boolean;
  approvalEmailSent: boolean;
  lastEmailError?: string;
  createdAt: Date;
  updatedAt: Date;
}

const applicationSchema = new Schema<IApplication>(
  {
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
      enum: YEAR_OF_STUDY_OPTIONS,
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
      enum: APPLICATION_STATUSES,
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
      type: Schema.Types.ObjectId,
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
      type: Schema.Types.ObjectId,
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
  },
  {
    timestamps: true,
    strict: 'throw',
  }
);

applicationSchema.index({ status: 1, createdAt: -1 });
applicationSchema.index({ source: 1 });
applicationSchema.index({ collegeNormalized: 1 });
applicationSchema.index({ referredBy: 1 });
applicationSchema.index({ createdAt: -1 });

export const Application: Model<IApplication> =
  (mongoose.models.Application as Model<IApplication>) ||
  mongoose.model<IApplication>('Application', applicationSchema);
