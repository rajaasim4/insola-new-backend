import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Admin } from '../models/Admin.js';
import { AppError } from '../../shared/errors/AppError.js';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRES_IN = '7d';

export async function loginAdmin(email: string, password: string) {
  // Find admin by email
  const admin = await Admin.findOne({ email: email.toLowerCase() });
  
  if (!admin) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
    });
  }

  // Verify password
  const isPasswordValid = await bcrypt.compare(password, admin.password);
  
  if (!isPasswordValid) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
    });
  }

  // Generate JWT token
  const token = jwt.sign(
    { 
      adminId: admin._id,
      email: admin.email,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  return {
    token,
    admin: {
      id: admin._id,
      email: admin.email,
      name: admin.name,
    },
  };
}

export async function createAdmin(email: string, password: string, name: string) {
  // Check if admin already exists
  const existingAdmin = await Admin.findOne({ email: email.toLowerCase() });
  
  if (existingAdmin) {
    throw new AppError({
      statusCode: 400,
      code: 'ADMIN_EXISTS',
      message: 'Admin with this email already exists',
    });
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 10);

  // Create admin
  const admin = await Admin.create({
    email: email.toLowerCase(),
    password: hashedPassword,
    name,
  });

  return {
    id: admin._id,
    email: admin.email,
    name: admin.name,
  };
}

export function verifyToken(token: string) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as {
      adminId: string;
      email: string;
    };
    return decoded;
  } catch (error) {
    throw new AppError({
      statusCode: 401,
      code: 'INVALID_TOKEN',
      message: 'Invalid or expired token',
    });
  }
}
