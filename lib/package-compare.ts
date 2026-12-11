import type { AssistantCandidate, BatteryFacts, BatteryOption } from "@/lib/local-assistant-types";

/** One plain-language point about a package: «plus» is something the customer gets, «minus» something they give up. */
export type Point = { tone: "plus" | "minus" | "info"; text: string };

const kr = (value: number) => `${new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 }).format(Math.abs(value))} kr`;
const minutes = (value: number) => `${Math.max(1, Math.round(Math.abs(value)))} min`;

/** The battery in a package as one short line, e.g. «3S 5000 mAh · 2 batterier · ca. 15 min kjøretid per lading (anslag)». */
export function batteryLine(facts: BatteryFacts) {
  const size = [facts.cells ? `${facts.cells}S` : "", facts.capacityMah ? `${facts.capacityMah} mAh` : ""].filter(Boolean).join(" ");
  const time = facts.minutesEach !== null ? ` · ca. ${Math.round(facts.minutesEach)} min ${facts.timeWord} per lading (anslag)` : "";
  return `${size || "Batteri"} · ${facts.count} ${facts.count === 1 ? "batteri" : "batterier"}${time}`;
}

/** What another battery choice gives and costs compared with the one in the package (FR-02 in 007). */
export function optionPoints(option: BatteryOption): Point[] {
  const points: Point[] = [];
  if (option.priceDelta !== 0) points.push({ tone: option.priceDelta > 0 ? "minus" : "plus", text: `${kr(option.priceDelta)} ${option.priceDelta > 0 ? "dyrere" : "billigere"}` });
  if (option.minutesDelta !== null && Math.abs(option.minutesDelta) >= 0.5) {
    points.push({ tone: option.minutesDelta > 0 ? "plus" : "minus", text: `ca. ${minutes(option.minutesDelta)} ${option.minutesDelta > 0 ? "lengre" : "kortere"} ${option.timeWord} per lading` });
  } else if (option.minutesDelta === null) {
    points.push({ tone: "info", text: `vi kan ikke anslå ${option.timeWord}en` });
  }
  if (!points.length) points.push({ tone: "info", text: "omtrent samme pris og tid" });
  return points;
}

export function optionTitle(option: BatteryOption) {
  const size = [option.cells ? `${option.cells}S` : "", option.capacityMah ? `${option.capacityMah} mAh` : ""].filter(Boolean).join(" ");
  return `${size || option.name} (${option.count} ${option.count === 1 ? "batteri" : "batterier"})`;
}

/**
 * How a 2nd or 3rd place package differs from 1st place: price, time per charge, number of batteries and open points.
 * Only facts from the packages themselves (FR-03 in 007).
 */
export function compareWithFirst(candidate: AssistantCandidate, first: AssistantCandidate): Point[] {
  if (candidate.id === first.id) return [];
  const points: Point[] = [];
  const diff = candidate.total - first.total;
  if (diff !== 0) points.push({ tone: diff > 0 ? "minus" : "plus", text: `${kr(diff)} ${diff > 0 ? "dyrere" : "billigere"} enn 1. plass` });
  const a = candidate.batteryFacts;
  const b = first.batteryFacts;
  if (a && b) {
    if (a.minutesEach !== null && b.minutesEach !== null && Math.abs(a.minutesEach - b.minutesEach) >= 1) {
      const longer = a.minutesEach > b.minutesEach;
      points.push({ tone: longer ? "plus" : "minus", text: `ca. ${minutes(a.minutesEach - b.minutesEach)} ${longer ? "lengre" : "kortere"} ${a.timeWord} per lading` });
    }
    if (a.count !== b.count) points.push({ tone: a.count > b.count ? "plus" : "minus", text: a.count > b.count ? `${a.count - b.count} flere batterier, så du kan holde på lenger før du må lade` : `${b.count - a.count} færre batterier` });
  }
  if (candidate.compatibility === "CONDITIONAL" && first.compatibility !== "CONDITIONAL") points.push({ tone: "minus", text: "du må sjekke noe selv før du kjøper" });
  if (candidate.vehicleId === first.vehicleId) points.unshift({ tone: "info", text: "samme modell, annen pakke" });
  return points;
}

/** A short, fixed explanation of the battery trade-off, written for a first-time buyer. */
export const BATTERY_EXPLAINER = [
  "Et større batteri (høyere mAh-tall) gir lengre tid per lading, men koster mer og veier mer.",
  "Flere batterier gir mer tid totalt, fordi du kan bytte når ett er tomt. Hvert batteri tar tid å lade.",
  "Tidene er anslag. Hvor lenge det varer avhenger av hvordan du kjører eller flyr, og av vær og kulde.",
];
