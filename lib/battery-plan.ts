import type { CatalogProduct } from "@/lib/catalog-types";
import type { TimeEstimate } from "@/lib/flight-time";

/** Limits for what a customer can ask for (FR-23). */
export const MAX_BATTERIES = 20;
export const MAX_MINUTES = 300;

export type BatteryRequest = { batteries: number | null; minutes: number | null };

const clamp = (value: number, max: number) => (Number.isFinite(value) && value >= 1 ? Math.min(Math.round(value), max) : null);

/** A number from a form field, or null when empty or out of range. */
export function requestNumber(value: unknown, max: number): number | null {
  if (value === null || value === undefined || value === "") return null;
  return clamp(Number(value), max);
}

/**
 * Reads a battery count or a total flying time from the customer's own words, e.g. «4 batterier»,
 * «3 ekstra batterier», «30 min flytid», «1 time», «halvtime». Only plain numbers are understood.
 */
export function parseBatteryRequest(text: string): BatteryRequest {
  const batteries = text.match(/(\d{1,3})\s*(?:stk\.?\s*|ekstra\s*)?batteri/i)?.[1];
  const minutes = text.match(/(\d{1,3})\s*(?:min\b|minutt|minutes?\b)/i)?.[1];
  const hours = text.match(/(\d)\s*(?:time|timer|t\b)/i)?.[1];
  const halfHour = /halvtime/i.test(text);
  return {
    batteries: batteries ? clamp(Number(batteries), MAX_BATTERIES) : null,
    minutes: minutes ? clamp(Number(minutes), MAX_MINUTES) : hours ? clamp(Number(hours) * 60, MAX_MINUTES) : halfHour ? 30 : null,
  };
}

/** Batteries in one product, from Elefun's product name: «4pk», «5pk», «5-Pack», «5stk». Otherwise one. */
export function packSize(battery: CatalogProduct) {
  const size = Number(battery.name.match(/(\d+)\s*-?\s*(?:pk|pack|stk)\b/i)?.[1]);
  return Number.isFinite(size) && size > 1 ? size : 1;
}

export type BatteryPlan = {
  /** What the customer asked for. */
  requested: BatteryRequest;
  /** Batteries in the package, and how many products (packs) that is. */
  batteries: number;
  units: number;
  perUnit: number;
  /** Batteries used at the same time (a car with two packs). */
  perFlight: number;
  minutesEach: number | null;
  totalMinutes: number | null;
  basis: TimeEstimate["basis"] | null;
  /** "flytid" or "kjøretid". */
  timeWord: string;
  /** Why the request could not be met, shown on the package card (FR-25). */
  note: string | null;
};

/**
 * How many battery products a package needs for the request (FR-24). The estimate is the time for one set of
 * batteries, from lib/flight-time.ts; without one, no time is guessed and the package keeps one set (FR-25).
 * `battery` is undefined when the battery is in the box and no extra battery is documented.
 */
export function planBatteries(request: BatteryRequest, vehicle: CatalogProduct, battery: CatalogProduct | undefined, estimate: TimeEstimate | null): BatteryPlan | null {
  if (request.batteries === null && request.minutes === null) return null;
  const timeWord = vehicle.vehicleType === "car" ? "kjøretid" : vehicle.vehicleType === "boat" ? "kjøretid" : "flytid";
  const perFlight = Math.max(1, vehicle.batteryCount);
  const base = { requested: request, perFlight, timeWord, basis: estimate?.basis ?? null, minutesEach: estimate?.minutes ?? null };

  if (!battery) {
    return { ...base, batteries: 0, units: 0, perUnit: 1, totalMinutes: estimate?.minutes ?? null, note: "Batteriet følger med modellen. Elefun oppgir ikke et ekstra batteri til den, så antallet kan ikke økes her." };
  }

  const perUnit = packSize(battery);
  let wanted = perFlight;
  let note: string | null = null;
  if (request.batteries !== null) wanted = Math.max(wanted, Math.ceil(request.batteries / perFlight) * perFlight);
  if (request.minutes !== null) {
    if (estimate) wanted = Math.max(wanted, Math.ceil(request.minutes / estimate.minutes) * perFlight);
    else note = `${timeWord[0].toUpperCase()}${timeWord.slice(1)} kan ikke anslås for denne modellen, så antall batterier er ikke regnet ut fra tiden.`;
  }
  const units = Math.ceil(wanted / perUnit);
  const batteries = units * perUnit;
  return {
    ...base,
    batteries,
    units,
    perUnit,
    totalMinutes: estimate ? Math.floor(batteries / perFlight) * estimate.minutes : null,
    note,
  };
}
