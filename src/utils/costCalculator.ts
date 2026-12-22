export const COST_WEIGHTS = Object.freeze({
  distance: 0.4,
  travelTime: 0.4,
  fuelCost: 0.2,
});

const roundToTwo = (value: number): number => Math.round(value * 100) / 100;

export const calculateEffectiveTravelTime = (
  travelTime: number,
  trafficMultiplier = 1,
): number => {
  return roundToTwo(travelTime * trafficMultiplier);
};

/**
 * Assignment effective cost formula:
 * (distance * 0.4) + (effectiveTravelTime * 0.4) + (fuelCost * 0.2)
 * where effectiveTravelTime = travelTime * trafficMultiplier.
 */
export const calculateEffectiveCost = (
  distance: number,
  travelTime: number,
  fuelCost: number,
  trafficMultiplier = 1,
): number => {
  const effectiveTravelTime = calculateEffectiveTravelTime(travelTime, trafficMultiplier);
  const rawCost =
    distance * COST_WEIGHTS.distance +
    effectiveTravelTime * COST_WEIGHTS.travelTime +
    fuelCost * COST_WEIGHTS.fuelCost;

  return roundToTwo(rawCost);
};
