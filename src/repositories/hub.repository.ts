import { FilterQuery, Types } from 'mongoose';
import {
  CreateHubInput,
  HubFilterOptions,
  IHub,
  PaginatedResult,
  PaginationOptions,
} from '../interfaces';
import { HubDocument, HubModel } from '../models';
import { buildPaginatedResult, normalizePagination } from './pagination.util';

const ALLOWED_HUB_SORT_FIELDS = ['createdAt', 'name', 'code', 'city', 'capacity'] as const;

export const createHub = async (input: CreateHubInput): Promise<HubDocument> => {
  return HubModel.create(input);
};

export const findHubById = async (id: string): Promise<IHub | null> => {
  return HubModel.findById(id).lean<IHub | null>();
};

export const findHubByCode = async (code: string): Promise<IHub | null> => {
  return HubModel.findOne({ code: code.toUpperCase().trim() }).lean<IHub | null>();
};

export const findHubsByIds = async (
  ids: Array<string | Types.ObjectId>,
): Promise<IHub[]> => {
  return HubModel.find({ _id: { $in: ids } }).lean<IHub[]>();
};

export const findAllHubs = async (
  filters: HubFilterOptions = {},
  pagination: PaginationOptions = {},
): Promise<PaginatedResult<IHub>> => {
  const query: FilterQuery<IHub> = {};

  if (filters.city) {
    query.city = new RegExp(`^${filters.city.trim()}$`, 'i');
  }
  if (typeof filters.isActive === 'boolean') {
    query.isActive = filters.isActive;
  }
  if (filters.search) {
    const escaped = filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { name: new RegExp(escaped, 'i') },
      { code: new RegExp(escaped, 'i') },
      { city: new RegExp(escaped, 'i') },
    ];
  }

  const { page, limit, skip, sort } = normalizePagination(
    pagination,
    'createdAt',
    ALLOWED_HUB_SORT_FIELDS,
  );

  const [items, totalItems] = await Promise.all([
    HubModel.find(query).sort(sort).skip(skip).limit(limit).lean<IHub[]>(),
    HubModel.countDocuments(query),
  ]);

  return buildPaginatedResult(items, totalItems, page, limit);
};

export const findAllActiveHubs = async (): Promise<IHub[]> => {
  return HubModel.find({ isActive: true }).lean<IHub[]>();
};

export const updateHubById = async (
  id: string,
  update: Partial<Pick<IHub, 'name' | 'city' | 'address' | 'location' | 'capacity' | 'isActive'>>,
): Promise<IHub | null> => {
  return HubModel.findByIdAndUpdate(id, update, {
    new: true,
    runValidators: true,
  }).lean<IHub | null>();
};

export const softDeleteHub = async (id: string): Promise<IHub | null> => {
  return HubModel.findByIdAndUpdate(id, { isActive: false }, { new: true }).lean<IHub | null>();
};

export const hubRepository = {
  create: createHub,
  findById: findHubById,
  findByCode: findHubByCode,
  findByIds: findHubsByIds,
  findAll: findAllHubs,
  findAllActive: findAllActiveHubs,
  updateById: updateHubById,
  softDelete: softDeleteHub,
};
