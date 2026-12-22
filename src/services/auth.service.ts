import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { AuthResponse, LoginInput, RegisterInput } from '../interfaces';
import { userRepository } from '../repositories';
import { JwtPayload, UserRole } from '../types/auth';
import { AppError } from '../utils/AppError';

const signToken = (payload: Omit<JwtPayload, 'iat' | 'exp'>): string => {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
};

export const register = async (input: RegisterInput): Promise<AuthResponse> => {
  const existing = await userRepository.findByEmail(input.email);
  if (existing) {
    throw AppError.conflict('An account with this email already exists', { email: input.email });
  }

  const user = await userRepository.create({
    name: input.name,
    email: input.email,
    password: input.password,
    role: input.role ?? UserRole.VIEWER,
  });

  const token = signToken({
    sub: user._id.toString(),
    email: user.email,
    role: user.role,
    name: user.name,
  });

  const userObj = user.toJSON() as unknown as AuthResponse['user'];
  return { token, user: userObj };
};

export const login = async (input: LoginInput): Promise<AuthResponse> => {
  const user = await userRepository.findByEmail(input.email, true);
  if (!user || !user.isActive) {
    throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const isMatch = await user.comparePassword(input.password);
  if (!isMatch) {
    throw AppError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const token = signToken({
    sub: user._id.toString(),
    email: user.email,
    role: user.role,
    name: user.name,
  });

  const userObj = user.toJSON() as unknown as AuthResponse['user'];
  return { token, user: userObj };
};

export const getProfile = async (userId: string) => {
  const user = await userRepository.findById(userId);
  if (!user) {
    throw AppError.notFound('User not found', 'USER_NOT_FOUND');
  }
  return user;
};

export const authService = {
  register,
  login,
  getProfile,
};
