export interface TrafficUpdatedEvent {
  updatedRouteIds: string[];
  blockedRouteIds: string[];
  updates: Array<{
    routeId: string;
    trafficMultiplier?: number;
    blocked?: boolean;
  }>;
  timestamp: string;
}

export interface RouteChangedEvent {
  routeId: string;
  sourceHub: string;
  destinationHub: string;
  blocked?: boolean;
  timestamp: string;
}

export interface DeliveryReroutedEvent {
  deliveryId: string;
  trackingId: string;
  previousRouteIds: string[];
  newRouteIds: string[];
  pathHubIds: string[];
  previousCost: number;
  newCost: number;
  estimatedTime: number;
  status: string;
  timestamp: string;
}

export interface DeliveryUnroutableEvent {
  deliveryId: string;
  trackingId: string;
  sourceHub: string;
  destinationHub: string;
  reason: string;
  timestamp: string;
}

export interface RecalculationCompletedEvent {
  jobId: string;
  reason: string;
  checkedCount: number;
  reroutedCount: number;
  unroutableCount: number;
  unchangedCount: number;
  durationMs: number;
  timestamp: string;
}

export interface DomainEventMap {
  'route.created': RouteChangedEvent;
  'route.blocked': RouteChangedEvent;
  'traffic.updated': TrafficUpdatedEvent;
  'delivery.rerouted': DeliveryReroutedEvent;
  'delivery.unroutable': DeliveryUnroutableEvent;
  'recalculation.completed': RecalculationCompletedEvent;
}

export type DomainEventName = keyof DomainEventMap;

export type DomainEventListener<K extends DomainEventName> = (
  payload: DomainEventMap[K],
) => void | Promise<void>;

export interface EventBus {
  emit: <K extends DomainEventName>(event: K, payload: DomainEventMap[K]) => void;
  on: <K extends DomainEventName>(event: K, listener: DomainEventListener<K>) => () => void;
  once: <K extends DomainEventName>(event: K, listener: DomainEventListener<K>) => () => void;
  off: <K extends DomainEventName>(event: K, listener: DomainEventListener<K>) => void;
  removeAllListeners: (event?: DomainEventName) => void;
}
