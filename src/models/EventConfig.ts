import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IBenefitItem {
  title: string;
  description: string;
}

export interface IFaqItem {
  question: string;
  answer: string;
}

export interface IEventConfig extends Document {
  configKey: string;
  eventName: string;
  eventSubtitle: string;
  eventDates: string;
  eventLocation: string;
  programIntroduction: string;
  registrationDeadline: Date;
  isRegistrationOpen: boolean;
  closedMessage: string;
  defaultQrCampaign: string;
  benefits: IBenefitItem[];
  responsibilities: string[];
  eligibilityCriteria: string[];
  faqs: IFaqItem[];
  contact: {
    email: string;
    phone: string;
    officeHours: string;
    coordinatorName: string;
  };
  updatedBy: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const eventConfigSchema = new Schema<IEventConfig>(
  {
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
      type: Schema.Types.ObjectId,
      ref: 'AdminUser',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const EventConfig: Model<IEventConfig> =
  (mongoose.models.EventConfig as Model<IEventConfig>) ||
  mongoose.model<IEventConfig>('EventConfig', eventConfigSchema);
