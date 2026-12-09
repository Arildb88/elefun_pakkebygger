import type { CatalogProduct } from "@/lib/catalog-types";
import { getVehicleSubcategories, type AssistantVehicleType } from "@/lib/assistant-categories";
import { controllerIdsFor, evaluatePackage, packageLines, rules } from "@/lib/compatibility";
import type { AssistantCandidate } from "@/lib/local-assistant-types";
import { planBatteries, type BatteryRequest } from "@/lib/battery-plan";
import { driveTime, flightTime } from "@/lib/flight-time";

const NO_REQUEST: BatteryRequest = { batteries: null, minutes: null };

/** Time for one set of batteries, from lib/flight-time.ts. Without data there is no estimate (FR-25). */
function timeFor(vehicle: CatalogProduct, battery: CatalogProduct | undefined) {
  if (vehicle.vehicleType === "fpv") return flightTime(vehicle, battery);
  if (vehicle.vehicleType === "car") return driveTime(vehicle, battery);
  return null;
}

function productById(products: CatalogProduct[], id: string, kind: CatalogProduct["kind"]) {
  return products.find((product) => product.id === id && product.kind === kind);
}

/**
 * Every reviewed package for one model. Compatibility is decided only by evaluatePackage in
 * lib/compatibility.ts; this function just enumerates the documented choices and keeps those it accepts.
 */
export function makeModelCandidates(products: CatalogProduct[], vehicle: CatalogProduct, request: BatteryRequest = NO_REQUEST): AssistantCandidate[] {
  const rule = rules[vehicle.id];
  if (!rule) return [];

  const batteries = rule.includedBattery
    ? [undefined]
    : rule.batteryIds.map((id) => productById(products, id, "battery")).filter((p): p is CatalogProduct => !!p);
  const chargers = rule.includedCharger
    ? [undefined]
    : rule.chargerIds.map((id) => productById(products, id, "charger")).filter((p): p is CatalogProduct => !!p);
  const radios = rule.controller?.included || rule.controller?.defaultNone
    ? [[]]
    : rule.controller?.sets?.length
      ? rule.controller.sets.map((_, index) => controllerIdsFor(rule, String(index)))
      : rule.controller?.noneLabel ? [[]] : [];
  const goggles = rule.gogglesIds?.map((id) => productById(products, id, "goggles")).filter((p): p is CatalogProduct => !!p) ?? [];

  if (!batteries.length || !chargers.length || !radios.length || (rule.gogglesIds?.length && !goggles.length)) return [];

  const candidates: AssistantCandidate[] = [];
  for (const battery of batteries) {
    for (const charger of chargers) {
      for (const controllerIds of radios) {
        const gogglesChoices = rule.gogglesIds?.length ? goggles : [undefined];
        for (const gogglesProduct of gogglesChoices) {
          const evaluation = evaluatePackage(vehicle, battery, charger, controllerIds, products, gogglesProduct);
          // UNKNOWN and INCOMPATIBLE never reach the customer; CONDITIONAL does, with its open points (FR-19).
          if (!evaluation.canAddToCart || (evaluation.status !== "CONFIRMED" && evaluation.status !== "RULE_DERIVED" && evaluation.status !== "CONDITIONAL")) continue;
          const batteryPlan = planBatteries(request, vehicle, battery, timeFor(vehicle, battery));
          // The battery count follows the request; the price and the budget check include every battery (FR-24).
          const lines = packageLines(products, vehicle, battery, charger, { controllerIds, goggles: gogglesProduct })
            .map((line) => battery && batteryPlan && line.product.id === battery.id ? { ...line, quantity: batteryPlan.units } : line);
          candidates.push({
            id: "",
            vehicleId: vehicle.id,
            vehicleName: vehicle.name,
            total: lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0),
            lines: lines.map(({ product, quantity }) => ({
              productId: product.id,
              name: product.name,
              kind: product.kind,
              price: product.price,
              quantity,
            })),
            compatibility: evaluation.status,
            cautions: evaluation.status === "CONDITIONAL" ? evaluation.reasons : [],
            batteryPlan,
            evidence: evaluation.evidence.map((entry) => `${entry.part}: ${entry.kind}`),
          });
        }
      }
    }
  }
  return candidates;
}

/** All reviewed packages in a category (and optional subcategory), cheapest first, with stable ids. */
export function makeCategoryCandidates(products: CatalogProduct[], vehicleType: AssistantVehicleType, subcategory: string, request: BatteryRequest = NO_REQUEST): AssistantCandidate[] {
  const vehicles = products.filter((product) =>
    product.kind === "vehicle" &&
    product.vehicleType === vehicleType &&
    !!rules[product.id] &&
    (!subcategory || getVehicleSubcategories(product, products).includes(subcategory)),
  );
  return vehicles
    .flatMap((vehicle) => makeModelCandidates(products, vehicle, request))
    .sort((a, b) => a.total - b.total)
    .map((candidate, index) => ({ ...candidate, id: `pakke-${index + 1}` }));
}

/**
 * Display order: packages that meet the customer's battery request before those that cannot (FR-25), then fully
 * checked before conditional (FR-19), and within each group the package closest to the budget first.
 */
export function sortByClosestToBudget(candidates: AssistantCandidate[], budget: number) {
  const unmet = (candidate: AssistantCandidate) => (candidate.batteryPlan?.note ? 1 : 0);
  const conditional = (candidate: AssistantCandidate) => (candidate.compatibility === "CONDITIONAL" ? 1 : 0);
  return [...candidates].sort((a, b) => unmet(a) - unmet(b) || conditional(a) - conditional(b) || Math.abs(budget - a.total) - Math.abs(budget - b.total));
}

/** The budget is an absolute upper limit: `within` never holds a package above it. */
/** A package that does what the customer asked for: no request, or a battery plan without a «cannot» note (FR-25). */
export const meetsBatteryRequest = (candidate: AssistantCandidate) => !candidate.batteryPlan?.note;

/**
 * Packages within the budget, and the cheapest package for the minimum-price notice (FR-02).
 * With a battery request, the cheapest is the cheapest package that meets it; if one can meet it but none of
 * those fit the budget, nothing is "within", so the customer sees the minimum price for what they asked (FR-25).
 */
export function splitByBudget(candidates: AssistantCandidate[], budget: number) {
  const meeting = candidates.filter(meetsBatteryRequest);
  const pool = meeting.length ? meeting : candidates;
  const cheapest = pool.reduce<AssistantCandidate | undefined>(
    (best, candidate) => (!best || candidate.total < best.total ? candidate : best),
    undefined,
  );
  const within = candidates.filter((candidate) => candidate.total <= budget);
  if (meeting.length && !within.some(meetsBatteryRequest)) return { within: [], cheapest };
  return { within, cheapest };
}
