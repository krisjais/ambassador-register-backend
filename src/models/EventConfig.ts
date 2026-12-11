import mongoose, { Document, Model, Schema } from 'mongoose';

export const FORM_FIELD_TYPES = [
  'text',
  'textarea',
  'email',
  'tel',
  'url',
  'number',
  'select',
] as const;

export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export interface IFormFieldConfig {
  key: string;
  label: string;
  type: FormFieldType;
  placeholder?: string;
  required: boolean;
  enabled: boolean;
  isBuiltIn: boolean;
  options?: string[];
}

export const DEFAULT_REGISTRATION_FIELDS: IFormFieldConfig[] = [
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
  registrationFields: IFormFieldConfig[];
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
    registrationFields: {
      type: [
        {
          key: { type: String, required: true, trim: true, maxlength: 60 },
          label: { type: String, required: true, trim: true, maxlength: 120 },
          type: {
            type: String,
            enum: FORM_FIELD_TYPES,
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
      default: () => DEFAULT_REGISTRATION_FIELDS,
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
