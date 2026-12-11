import type { BatteryPlan } from "@/lib/battery-plan";

export type AssistantLine = {
  productId: string;
  name: string;
  kind: string;
  price: number;
  quantity: number;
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

