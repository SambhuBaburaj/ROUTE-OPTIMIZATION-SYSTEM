import mongoose from 'mongoose';
import { env } from './env';
import { logger } from './logger';

let listenersRegistered = false;

export const getDatabaseStatus = (): string => {
  const states: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] ?? 'unknown';
};

export const connectDatabase = async (): Promise<void> => {
  if (!env.MONGODB_URI) {
    throw new Error(
      'MONGODB_URI is not configured. Copy .env.example to .env and paste your MongoDB connection string.',
    );
  }

  if (!listenersRegistered) {
    mongoose.connection.on('connected', () => {
      logger.info('MongoDB connection established');
    });
    mongoose.connection.on('error', (error: Error) => {
      logger.error({ err: error }, 'MongoDB connection error');
    });
    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });
    listenersRegistered = true;
  }

  await mongoose.connect(env.MONGODB_URI, {
    autoIndex: env.NODE_ENV !== 'production',
    serverSelectionTimeoutMS: 5000,
  });
};

export const disconnectDatabase = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('MongoDB connection closed gracefully');
  }
};
