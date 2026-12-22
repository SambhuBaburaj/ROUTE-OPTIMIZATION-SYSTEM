import {
  CreateHubInput,
  HubFilterOptions,
  IHub,
  PaginatedResult,
  PaginationOptions,
} from '../interfaces';
import { hubRepository } from '../repositories';
import { AppError } from '../utils/AppError';
import { invalidateRouteCaches } from './cacheKeys';

export const createHub = async (input: CreateHubInput): Promise<IHub> => {
  const existing = await hubRepository.findByCode(input.code);
  if (existing) {
    throw AppError.conflict(`Hub with code ${input.code.toUpperCase()} already exists`, {
      code: input.code,
    });
  }

  const hub = await hubRepository.create(input);
  return hub.toJSON() as IHub;
};

export const getHubById = async (id: string): Promise<IHub> => {
  const hub = await hubRepository.findById(id);
  if (!hub) {
    throw AppError.notFound('Hub not found', 'HUB_NOT_FOUND');
  }
  return hub;
};

export const listHubs = async (
  filters: HubFilterOptions = {},
  pagination: PaginationOptions = {},
): Promise<PaginatedResult<IHub>> => {
  return hubRepository.findAll(filters, pagination);
};

export const updateHub = async (
  id: string,
  update: Partial<Pick<IHub, 'name' | 'city' | 'address' | 'location' | 'capacity' | 'isActive'>>,
): Promise<IHub> => {
  const updated = await hubRepository.updateById(id, update);
  if (!updated) {
    throw AppError.notFound('Hub not found', 'HUB_NOT_FOUND');
  }
  await invalidateRouteCaches();
  return updated;
};

export const removeHub = async (id: string): Promise<IHub> => {
  const deleted = await hubRepository.softDelete(id);
  if (!deleted) {
    throw AppError.notFound('Hub not found', 'HUB_NOT_FOUND');
  }
  await invalidateRouteCaches();
  return deleted;
};

export const hubService = {
  create: createHub,
  getById: getHubById,
  list: listHubs,
  update: updateHub,
  remove: removeHub,
};
