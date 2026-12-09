import type { CatalogProduct } from "@/lib/catalog-types";
import { getVehicleSubcategories, type AssistantVehicleType } from "@/lib/assistant-categories";
import { controllerIdsFor, evaluatePackage, packageLines, rules } from "@/lib/compatibility";
import type { AssistantCandidate } from "@/lib/local-assistant-types";

function productById(products: CatalogProduct[], id: string, kind: CatalogProduct["kind"]) {
  return products.find((product) => product.id === id && product.kind === kind);
}

/**
 * Every reviewed package for one model. Compatibility is decided only by evaluatePackage in
 * lib/compatibility.ts; this function just enumerates the documented choices and keeps those it accepts.
 */
export function makeModelCandidates(products: CatalogProduct[], vehicle: CatalogProduct): AssistantCandidate[] {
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
          const lines = packageLines(products, vehicle, battery, charger, { controllerIds, goggles: gogglesProduct });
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
            evidence: evaluation.evidence.map((entry) => `${entry.part}: ${entry.kind}`),
          });
        }
      }
    }
  }
  return candidates;
}

/** All reviewed packages in a category (and optional subcategory), cheapest first, with stable ids. */
export function makeCategoryCandidates(products: CatalogProduct[], vehicleType: AssistantVehicleType, subcategory: string): AssistantCandidate[] {
  const vehicles = products.filter((product) =>
    product.kind === "vehicle" &&
    product.vehicleType === vehicleType &&
    !!rules[product.id] &&
    (!subcategory || getVehicleSubcategories(product, products).includes(subcategory)),
  );
  return vehicles
    .flatMap((vehicle) => makeModelCandidates(products, vehicle))
    .sort((a, b) => a.total - b.total)
    .map((candidate, index) => ({ ...candidate, id: `pakke-${index + 1}` }));
}

/**
 * Display order: fully checked packages before conditional ones (FR-19), and within each group the package
 * closest to the budget (most expensive within it) first; ties keep price order.
 */
export function sortByClosestToBudget(candidates: AssistantCandidate[], budget: number) {
  const conditional = (candidate: AssistantCandidate) => (candidate.compatibility === "CONDITIONAL" ? 1 : 0);
  return [...candidates].sort((a, b) => conditional(a) - conditional(b) || Math.abs(budget - a.total) - Math.abs(budget - b.total));
}

/** The budget is an absolute upper limit: `within` never holds a package above it. */
export function splitByBudget(candidates: AssistantCandidate[], budget: number) {
  const within = candidates.filter((candidate) => candidate.total <= budget);
  const cheapest = candidates.reduce<AssistantCandidate | undefined>(
    (best, candidate) => (!best || candidate.total < best.total ? candidate : best),
    undefined,
  );
  return { within, cheapest };
}
