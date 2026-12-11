import crypto from 'crypto';
import { Application } from '../models/Application';

const ALPHANUMERIC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomChars(length: number): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += ALPHANUMERIC[bytes[i] % ALPHANUMERIC.length];
  }
  return out;
}

export async function generateUniqueApplicationId(): Promise<string> {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = `APP-${year}-${randomChars(6)}`;
    const existing = await Application.exists({ applicationId: candidate });
    if (!existing) {
      return candidate;
    }
  }
  return `APP-${year}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export async function generateUniqueAmbassadorCredentials(): Promise<{
  ambassadorId: string;
  referralCode: string;
}> {
  const year = new Date().getFullYear();
  let ambassadorId = '';
  let referralCode = '';

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = `AMB-${year}-${randomChars(4)}`;
    const existing = await Application.exists({ ambassadorId: candidate });
    if (!existing) {
      ambassadorId = candidate;
      break;
    }
  }

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = `CA${randomChars(6)}`;
    const existing = await Application.exists({ referralCode: candidate });
    if (!existing) {
      referralCode = candidate;
      break;
    }
  }

  if (!ambassadorId) {
    ambassadorId = `AMB-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  }
  if (!referralCode) {
    referralCode = `CA${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  }

  return { ambassadorId, referralCode };
}
