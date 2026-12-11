import type { BatteryPlan } from "@/lib/battery-plan";

export type AssistantLine = {
  productId: string;
  name: string;
  kind: string;
  price: number;
  quantity: number;
};

/** The battery in a package, from catalog data only. Times are estimates from lib/flight-time.ts (FR-02 in 007). */
export type BatteryFacts = {
  name: string;
  cells: number | null;
  capacityMah: number | null;
  /** How many batteries the package holds with this choice. */
  count: number;
  /** Estimated minutes for one set of batteries, or null when it cannot be estimated. */
  minutesEach: number | null;
  /** "flytid" or "kjøretid". */
  timeWord: string;
};

/** Another battery that fits the same model, with what it changes compared with the package it belongs to. */
export type BatteryOption = BatteryFacts & {
  /** Package total with this battery, and the difference from the package it belongs to. */
  total: number;
  priceDelta: number;
  minutesDelta: number | null;
};

export type AssistantCandidate = {
  id: string;
  vehicleId: string;
  vehicleName: string;
  total: number;
  lines: AssistantLine[];
  compatibility: "CONFIRMED" | "RULE_DERIVED" | "CONDITIONAL";
  /** What the customer must check for a CONDITIONAL package (FR-19). Missing on packages saved before T-10. */
  cautions?: string[];
  /** Batteries for the customer's requested count or time (FR-24). Missing when nothing was asked for. */
  batteryPlan?: BatteryPlan | null;
  evidence: string[];
  /** The battery in this package, or null when it is in the box and Elefun documents no other (FR-02 in 007). */
  batteryFacts?: BatteryFacts | null;
  /** Elefun's own customer rating for the model, copied from elefun.no. Missing when Elefun has none (FR-04 in 007). */
  rating?: { stars: number; count: number } | null;
  /** Other batteries that fit this model, cheapest first (FR-02 in 007). */
  batteryOptions?: BatteryOption[];
};

/** A finished package from the package consultant, stored on the server (FR-17). */
export type AssistantDraft = {
  id: string;
  createdAt: string;
  /** "ai": a suggestion written by the browser model. "cart": a package the customer put in the cart without AI text. */
  source: "ai" | "cart";
  model: string;
  title: string;
  summary: string;
  customer: {
    vehicleType: string;
    categoryLabel: string;
    subcategory: string;
    vehicleName: string;
    budget: number;
    experience: string;
    ageGroup: string;
    needs: string;
    /** Requested battery count and total time in minutes (FR-23). Missing on drafts saved before T-14. */
    batteries?: number | null;
    targetMinutes?: number | null;
  };
  selectedCandidateId: string;
  alternatives: AssistantCandidate[];
  status: "waiting" | "approved" | "rejected";
  /** When the customer put this package in the cart, if they did. */
  addedToCartAt: string | null;
};

export type ConsultantCustomer = Omit<AssistantDraft["customer"], "vehicleName">;

/** Response from /api/pakkekonsulent. `candidates` are the three packages in rank order (1st place first). The server never runs a language model. */
export type ConsultantResponse =
  | { status: "ok"; customer: ConsultantCustomer; candidates: AssistantCandidate[]; notice: string | null; prompt: string; optionIds: string[] }
  | { status: "over-budget"; customer: ConsultantCustomer; minimumTotal: number; cheapest: AssistantCandidate }
  | { status: "error"; error: string };

