import mongoose from 'mongoose';
import { env } from '../config/env';
import { ensureDefaultSeedData } from '../services/seedService';

async function runSeed() {
  try {
    await mongoose.connect(env.MONGODB_URI);
    await ensureDefaultSeedData();
    console.log('Seed completed successfully.');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

runSeed();
