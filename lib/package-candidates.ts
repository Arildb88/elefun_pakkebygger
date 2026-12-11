import type { CatalogProduct } from "@/lib/catalog-types";
import { getVehicleSubcategories, type AssistantVehicleType } from "@/lib/assistant-categories";
import { controllerIdsFor, evaluatePackage, packageLines, rules } from "@/lib/compatibility";
import type { AssistantCandidate, BatteryFacts, BatteryOption } from "@/lib/local-assistant-types";
import { packSize, planBatteries, type BatteryRequest } from "@/lib/battery-plan";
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
          const batteryLine = lines.find((line) => battery && line.product.id === battery.id);
          const timeWord = vehicle.vehicleType === "fpv" ? "flytid" : "kjøretid";
          const facts: BatteryFacts | null = battery
            ? { name: battery.name, cells: battery.cells, capacityMah: battery.capacityMah, count: (batteryLine?.quantity ?? 1) * packSize(battery), minutesEach: timeFor(vehicle, battery)?.minutes ?? null, timeWord }
            : null;
          candidates.push({
            batteryFacts: facts,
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
  return withBatteryOptions(candidates);
}

/**
 * Gives each package the other battery choices for the same model, with price and time differences (FR-02 in 007).
 * The cheapest package per battery is compared, so the customer sees what a different battery changes.
 */
function withBatteryOptions(candidates: AssistantCandidate[]): AssistantCandidate[] {
  const cheapestPerBattery = new Map<string, AssistantCandidate>();
  for (const candidate of candidates) {
    const key = candidate.batteryFacts?.name;
    if (!key) continue;
    const best = cheapestPerBattery.get(key);
    if (!best || candidate.total < best.total) cheapestPerBattery.set(key, candidate);
  }
  return candidates.map((candidate) => {
    const own = candidate.batteryFacts;
    if (!own) return candidate;
    const batteryOptions: BatteryOption[] = [...cheapestPerBattery.values()]
      .filter((other) => other.batteryFacts && other.batteryFacts.name !== own.name)
      .map((other) => ({
        ...other.batteryFacts!,
        total: other.total,
        priceDelta: other.total - candidate.total,
        minutesDelta: own.minutesEach !== null && other.batteryFacts!.minutesEach !== null ? other.batteryFacts!.minutesEach - own.minutesEach : null,
      }))
      .sort((a, b) => a.total - b.total);
    return batteryOptions.length ? { ...candidate, batteryOptions } : candidate;
  });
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

/** How many packages the customer is shown, ranked first to third place (FR-02 in 006). */
export const PODIUM_SIZE = 3;

/** The catalog's own tag for the customer's level, or "" when the level does not narrow anything down. */
export function experienceTag(experience: string) {
  return /nybegynner/i.test(experience) ? "experience:beginner" : /erfaren/i.test(experience) && !/litt/i.test(experience) ? "experience:experienced" : "";
}

/**
 * Rank order: requests met first, then models meant for the customer's level, then fully checked before
 * conditional, then cheapest first. `fits` holds the vehicle ids that suit the customer's level (FR-08 in 006).
 */
export function rankPackages(candidates: AssistantCandidate[], fits?: Set<string>) {
  const unmet = (candidate: AssistantCandidate) => (candidate.batteryPlan?.note ? 1 : 0);
  const misfit = (candidate: AssistantCandidate) => (fits && !fits.has(candidate.vehicleId) ? 1 : 0);
  const conditional = (candidate: AssistantCandidate) => (candidate.compatibility === "CONDITIONAL" ? 1 : 0);
  return [...candidates].sort((a, b) => unmet(a) - unmet(b) || misfit(a) - misfit(b) || conditional(a) - conditional(b) || a.total - b.total);
}

/** Ranked packages, one per model first, then more packages of the same models (FR-03 in 006). */
function distinctModelsFirst(ranked: AssistantCandidate[]) {
  const seen = new Set<string>();
  const first = ranked.filter((candidate) => !seen.has(candidate.vehicleId) && !!seen.add(candidate.vehicleId));
  return [...first, ...ranked.filter((candidate) => !first.includes(candidate))];
}

export type PackageSearch =
  | { status: "ok"; podium: AssistantCandidate[]; notice: string | null; cheapest: AssistantCandidate }
  | { status: "over-budget"; cheapest: AssistantCandidate }
  | { status: "none" };

/**
 * The three packages to show, within the budget. Packages of the type the customer asked for come first;
 * if there are fewer than three, the rest are the best other packages in the category, with a notice (FR-03).
 * Used by both API routes so a saved package id always means the same package.
 */
export function findPackages(
  products: CatalogProduct[],
  customer: { vehicleType: AssistantVehicleType; subcategory: string; budget: number; experience?: string },
  request: BatteryRequest = NO_REQUEST,
): PackageSearch {
  const all = makeCategoryCandidates(products, customer.vehicleType, "", request);
  const productOf = (candidate: AssistantCandidate) => products.find((product) => product.id === candidate.vehicleId);
  const tag = experienceTag(customer.experience ?? "");
  const fits = tag ? new Set(products.filter((product) => product.tags.includes(tag)).map((product) => product.id)) : undefined;
  const ofType = customer.subcategory
    ? all.filter((candidate) => { const vehicle = productOf(candidate); return !!vehicle && getVehicleSubcategories(vehicle, products).includes(customer.subcategory); })
    : all;
  // A type the catalog has no packages for is the same as no type: the customer still gets packages.
  const matching = ofType.length ? ofType : all;
  const { within, cheapest } = splitByBudget(matching, customer.budget);
  if (!cheapest) return { status: "none" };
  if (!within.length) return { status: "over-budget", cheapest };

  const podium = distinctModelsFirst(rankPackages(within, fits)).slice(0, PODIUM_SIZE);
  let notice: string | null = null;
  if (podium.length < PODIUM_SIZE && matching !== all) {
    const others = distinctModelsFirst(rankPackages(splitByBudget(all.filter((candidate) => !matching.includes(candidate)), customer.budget).within, fits));
    podium.push(...others.slice(0, PODIUM_SIZE - podium.length));
    const type = customer.subcategory.toLowerCase();
    const count = within.length;
    notice = `Vi har bare ${count} ${type}-${count === 1 ? "pakke" : "pakker"} innenfor budsjettet. De andre er de nærmeste alternativene.`;
  } else if (customer.subcategory && !ofType.length) {
    notice = `Vi har ingen ${customer.subcategory.toLowerCase()}-pakker, så her er andre pakker i samme kategori.`;
  }
  return { status: "ok", podium, notice, cheapest };
}
