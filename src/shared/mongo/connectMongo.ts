import mongoose from 'mongoose';
import { AppError } from '../errors/AppError.js';

export async function connectMongo() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new AppError({
      statusCode: 500,
      code: 'MONGODB_URI_MISSING',
      message: 'Missing MONGODB_URI env var',
    });
  }

  const safeUri = uri.replace(/:\/\/[^@]+@/g, '://***:***@');

  const mode = process.env.NODE_ENV === 'production'

  if(!mode){
    console.log(`Connecting to MongoDB: ${safeUri}`);
  }

  await mongoose.connect(uri);
}
