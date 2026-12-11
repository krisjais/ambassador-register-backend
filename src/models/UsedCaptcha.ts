import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IUsedCaptcha extends Document {
  nonce: string;
  expiresAt: Date;
}

const usedCaptchaSchema = new Schema<IUsedCaptcha>({
  nonce: {
    type: String,
    required: true,
    unique: true,
  },
  expiresAt: {
    type: Date,
    required: true,
    expires: 0,
  },
});

export const UsedCaptcha: Model<IUsedCaptcha> =
  (mongoose.models.UsedCaptcha as Model<IUsedCaptcha>) ||
  mongoose.model<IUsedCaptcha>('UsedCaptcha', usedCaptchaSchema);
