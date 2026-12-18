export type WeightUnit = 'lbs' | 'kg';
export type DistanceUnit = 'km' | 'mi';

export interface UnitPreferences {
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
}

const STORAGE_KEY = 'fitquest_unit_prefs_v1';
export const UNIT_PREFS_CHANGE_EVENT = 'fitquest:unit-prefs-change';

const KG_PER_LB = 0.45359237;
const KM_PER_MI = 1.609344;

export function getUnitPreferences(): UnitPreferences {
  if (typeof window === 'undefined') {
    return { weightUnit: 'lbs', distanceUnit: 'km' };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { weightUnit: 'lbs', distanceUnit: 'km' };
    const parsed = JSON.parse(raw) as Partial<UnitPreferences>;
    return {
      weightUnit: parsed.weightUnit === 'kg' ? 'kg' : 'lbs',
      distanceUnit: parsed.distanceUnit === 'mi' ? 'mi' : 'km',
    };
  } catch {
    return { weightUnit: 'lbs', distanceUnit: 'km' };
  }
}

export function setUnitPreferences(next: UnitPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / private mode errors
  }
  window.dispatchEvent(new CustomEvent<UnitPreferences>(UNIT_PREFS_CHANGE_EVENT, { detail: next }));
}

export function lbsToDisplay(lbs: number, unit: WeightUnit): number {
  return unit === 'kg' ? lbs * KG_PER_LB : lbs;
}

export function displayToLbs(value: number, unit: WeightUnit): number {
  return unit === 'kg' ? value / KG_PER_LB : value;
}

export function kmToDisplay(km: number, unit: DistanceUnit): number {
  return unit === 'mi' ? km / KM_PER_MI : km;
}

export function displayToKm(value: number, unit: DistanceUnit): number {
  return unit === 'mi' ? value * KM_PER_MI : value;
}

export function formatWeight(lbs: number, unit: WeightUnit, decimals = 1): string {
  const val = lbsToDisplay(lbs, unit);
  const rounded = Number(val.toFixed(decimals));
  return `${rounded} ${unit.toUpperCase()}`;
}

export function formatDistance(km: number, unit: DistanceUnit, decimals = 1): string {
  const val = kmToDisplay(km, unit);
  return `${val.toFixed(decimals)} ${unit.toUpperCase()}`;
}