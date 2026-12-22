import { connectDatabase, disconnectDatabase } from '../config/database';
import { logger } from '../config/logger';
import {
  deliveryRepository,
  hubRepository,
  routeRepository,
  userRepository,
} from '../repositories';
import { invalidateRouteCaches, optimizationService } from '../services';
import { UserRole } from '../types/auth';
import { DeliveryPriority, DeliveryStatus } from '../types/domain';

const SEED_USERS = [
  {
    name: 'Admin User',
    email: 'admin@logistics.local',
    password: 'Password@123',
    role: UserRole.ADMIN,
  },
  {
    name: 'Dispatcher User',
    email: 'dispatcher@logistics.local',
    password: 'Password@123',
    role: UserRole.DISPATCHER,
  },
  {
    name: 'Driver User',
    email: 'driver@logistics.local',
    password: 'Password@123',
    role: UserRole.DRIVER,
  },
  {
    name: 'Viewer User',
    email: 'viewer@logistics.local',
    password: 'Password@123',
    role: UserRole.VIEWER,
  },
];

const SEED_HUBS = [
  {
    name: 'Delhi North Hub',
    code: 'DEL',
    city: 'Delhi',
    address: 'Okhla Industrial Area, New Delhi',
    location: { type: 'Point' as const, coordinates: [77.209, 28.6139] as [number, number] },
    capacity: 5000,
  },
  {
    name: 'Jaipur Logistics Hub',
    code: 'JAI',
    city: 'Jaipur',
    address: 'Sitapura Industrial Area, Jaipur',
    location: { type: 'Point' as const, coordinates: [75.7873, 26.9124] as [number, number] },
    capacity: 2500,
  },
  {
    name: 'Mumbai West Hub',
    code: 'MUM',
    city: 'Mumbai',
    address: 'Bhiwandi Warehouse Zone, Mumbai',
    location: { type: 'Point' as const, coordinates: [72.8777, 19.076] as [number, number] },
    capacity: 6000,
  },
  {
    name: 'Pune Express Hub',
    code: 'PUN',
    city: 'Pune',
    address: 'Chakan Logistics Park, Pune',
    location: { type: 'Point' as const, coordinates: [73.8567, 18.5204] as [number, number] },
    capacity: 3000,
  },
  {
    name: 'Hyderabad Central Hub',
    code: 'HYD',
    city: 'Hyderabad',
    address: 'Shamshabad Freight Terminal, Hyderabad',
    location: { type: 'Point' as const, coordinates: [78.4867, 17.385] as [number, number] },
    capacity: 4000,
  },
  {
    name: 'Bengaluru South Hub',
    code: 'BLR',
    city: 'Bengaluru',
    address: 'Whitefield Logistics Park, Bengaluru',
    location: { type: 'Point' as const, coordinates: [77.5946, 12.9716] as [number, number] },
    capacity: 4500,
  },
  {
    name: 'Chennai Port Hub',
    code: 'CHE',
    city: 'Chennai',
    address: 'Sriperumbudur Hub, Chennai',
    location: { type: 'Point' as const, coordinates: [80.2707, 13.0827] as [number, number] },
    capacity: 3800,
  },
];

interface SeedRouteDef {
  from: string;
  to: string;
  distance: number;
  travelTime: number;
  fuelCost: number;
  trafficMultiplier?: number;
  blocked?: boolean;
}

/**
 * Includes:
 * - Multiple alternative paths (DEL -> CHE via HYD or via MUM/PUN/BLR)
 * - Deliberate 3-hub circular route: MUM -> PUN -> HYD -> MUM
 * - Deliberate blocked route: DEL -> BLR
 */
const SEED_ROUTES: SeedRouteDef[] = [
  { from: 'DEL', to: 'JAI', distance: 280, travelTime: 240, fuelCost: 110, trafficMultiplier: 1 },
  { from: 'JAI', to: 'MUM', distance: 1140, travelTime: 840, fuelCost: 420, trafficMultiplier: 1.1 },
  { from: 'DEL', to: 'HYD', distance: 1550, travelTime: 1080, fuelCost: 560, trafficMultiplier: 1.2 },
  { from: 'DEL', to: 'BLR', distance: 2150, travelTime: 1500, fuelCost: 780, blocked: true },
  { from: 'MUM', to: 'PUN', distance: 150, travelTime: 140, fuelCost: 65, trafficMultiplier: 1.4 },
  { from: 'PUN', to: 'HYD', distance: 560, travelTime: 460, fuelCost: 220, trafficMultiplier: 1 },
  { from: 'HYD', to: 'MUM', distance: 710, travelTime: 580, fuelCost: 280, trafficMultiplier: 1 },
  { from: 'PUN', to: 'BLR', distance: 840, travelTime: 650, fuelCost: 310, trafficMultiplier: 1 },
  { from: 'HYD', to: 'BLR', distance: 570, travelTime: 450, fuelCost: 215, trafficMultiplier: 1 },
  { from: 'HYD', to: 'CHE', distance: 630, travelTime: 510, fuelCost: 240, trafficMultiplier: 1 },
  { from: 'BLR', to: 'CHE', distance: 350, travelTime: 300, fuelCost: 135, trafficMultiplier: 1.1 },
  { from: 'MUM', to: 'BLR', distance: 980, travelTime: 780, fuelCost: 370, trafficMultiplier: 1 },
];

const SEED_DELIVERIES = [
  {
    trackingId: 'TRK-1001',
    from: 'DEL',
    to: 'CHE',
    priority: DeliveryPriority.HIGH,
    notes: 'Priority electronics shipment',
  },
  {
    trackingId: 'TRK-1002',
    from: 'DEL',
    to: 'BLR',
    priority: DeliveryPriority.URGENT,
    notes: 'Direct DEL->BLR route is blocked; routed via alternate path',
  },
  {
    trackingId: 'TRK-1003',
    from: 'MUM',
    to: 'CHE',
    priority: DeliveryPriority.MEDIUM,
    notes: 'Standard freight parcel',
  },
];

const runSeed = async (): Promise<void> => {
  await connectDatabase();

  let usersCreated = 0;
  for (const userDef of SEED_USERS) {
    const existing = await userRepository.findByEmail(userDef.email);
    if (!existing) {
      await userRepository.create(userDef);
      usersCreated += 1;
    }
  }

  const hubIdByCode = new Map<string, string>();
  let hubsCreated = 0;

  for (const hubDef of SEED_HUBS) {
    const existing = await hubRepository.findByCode(hubDef.code);
    if (existing) {
      hubIdByCode.set(hubDef.code, existing._id.toString());
    } else {
      const created = await hubRepository.create(hubDef);
      hubIdByCode.set(hubDef.code, created._id.toString());
      hubsCreated += 1;
    }
  }

  let routesCreated = 0;
  for (const routeDef of SEED_ROUTES) {
    const sourceHub = hubIdByCode.get(routeDef.from);
    const destinationHub = hubIdByCode.get(routeDef.to);
    if (!sourceHub || !destinationHub) {
      throw new Error(`Missing hub reference for route ${routeDef.from} -> ${routeDef.to}`);
    }

    const existing = await routeRepository.findByHubPair(sourceHub, destinationHub);
    if (!existing) {
      await routeRepository.create({
        sourceHub,
        destinationHub,
        distance: routeDef.distance,
        travelTime: routeDef.travelTime,
        fuelCost: routeDef.fuelCost,
        trafficMultiplier: routeDef.trafficMultiplier ?? 1,
        blocked: routeDef.blocked ?? false,
      });
      routesCreated += 1;
    }
  }

  await invalidateRouteCaches();

  let deliveriesCreated = 0;
  for (const deliveryDef of SEED_DELIVERIES) {
    const existing = await deliveryRepository.findByTrackingId(deliveryDef.trackingId);
    if (existing) {
      continue;
    }

    const sourceHub = hubIdByCode.get(deliveryDef.from);
    const destinationHub = hubIdByCode.get(deliveryDef.to);
    if (!sourceHub || !destinationHub) {
      continue;
    }

    const optimal = await optimizationService.optimizeRoute(sourceHub, destinationHub, true);
    await deliveryRepository.create({
      trackingId: deliveryDef.trackingId,
      sourceHub,
      destinationHub,
      assignedRouteIds: optimal.found ? optimal.routeIds : [],
      pathHubIds: optimal.found ? optimal.pathHubIds : [],
      totalCost: optimal.found ? optimal.totalCost : 0,
      estimatedTime: optimal.found ? optimal.totalTravelTime : 0,
      status: optimal.found ? DeliveryStatus.PENDING : DeliveryStatus.UNROUTABLE,
      priority: deliveryDef.priority,
      notes: deliveryDef.notes,
    });
    deliveriesCreated += 1;
  }

  logger.info(
    {
      usersCreated,
      hubsCreated,
      routesCreated,
      deliveriesCreated,
      totalHubs: hubIdByCode.size,
      totalRoutes: SEED_ROUTES.length,
    },
    'Seed completed successfully',
  );
};

runSeed()
  .catch((error: unknown) => {
    logger.fatal({ err: error }, 'Seed failed');
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
