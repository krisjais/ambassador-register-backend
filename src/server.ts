import mongoose from 'mongoose';
import { createApp } from './app';
import { env } from './config/env';
import { ensureDefaultSeedData } from './services/seedService';

async function startServer() {
  try {
    await mongoose.connect(env.MONGODB_URI);
    console.log('Connected to MongoDB');

    await ensureDefaultSeedData();
    console.log('Default configuration and admin accounts verified');

    const app = createApp();
    app.listen(env.PORT, () => {
      console.log(`Campus Ambassador API listening on port ${env.PORT}`);
    });
  } catch (err) {
    console.error('Failed to start backend server:', err);
    process.exit(1);
  }
}

startServer();
