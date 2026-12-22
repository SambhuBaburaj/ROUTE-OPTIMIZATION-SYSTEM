import { FilterQuery } from 'mongoose';
import {
  CreateUserInput,
  IUser,
  PaginatedResult,
  PaginationOptions,
} from '../interfaces';
import { UserDocument, UserModel } from '../models';
import { buildPaginatedResult, normalizePagination } from './pagination.util';

const ALLOWED_USER_SORT_FIELDS = ['createdAt', 'name', 'email', 'role'] as const;

export const createUser = async (input: CreateUserInput): Promise<UserDocument> => {
  return UserModel.create(input);
};

export const findUserById = async (id: string): Promise<IUser | null> => {
  return UserModel.findById(id).lean<IUser | null>();
};

export const findUserByEmail = async (
  email: string,
  includePassword = false,
): Promise<UserDocument | null> => {
  const query = UserModel.findOne({ email: email.toLowerCase().trim() });
  if (includePassword) {
    query.select('+password');
  }
  return query.exec();
};

export const findAllUsers = async (
  filter: FilterQuery<IUser> = {},
  pagination: PaginationOptions = {},
): Promise<PaginatedResult<IUser>> => {
  const { page, limit, skip, sort } = normalizePagination(
    pagination,
    'createdAt',
    ALLOWED_USER_SORT_FIELDS,
  );

  const [items, totalItems] = await Promise.all([
    UserModel.find(filter).sort(sort).skip(skip).limit(limit).lean<IUser[]>(),
    UserModel.countDocuments(filter),
  ]);

  return buildPaginatedResult(items, totalItems, page, limit);
};

export const updateUserById = async (
  id: string,
  update: Partial<Pick<IUser, 'name' | 'role' | 'isActive'>>,
): Promise<IUser | null> => {
  return UserModel.findByIdAndUpdate(id, update, {
    new: true,
    runValidators: true,
  }).lean<IUser | null>();
};

export const userRepository = {
  create: createUser,
  findById: findUserById,
  findByEmail: findUserByEmail,
  findAll: findAllUsers,
  updateById: updateUserById,
};
