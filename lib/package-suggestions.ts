import { ASSISTANT_CATEGORIES, subcategoryFromText, type AssistantVehicleType } from "@/lib/assistant-categories";
import { MAX_BATTERIES, MAX_MINUTES, parseBatteryRequest, requestNumber, type BatteryRequest } from "@/lib/battery-plan";
import type { AssistantCandidate, AssistantDraft, ConsultantCustomer } from "@/lib/local-assistant-types";

export const TITLE_MAX = 120;
export const SUMMARY_MAX = 1000;
export const NO_MODEL_LABEL = "Uten språkmodell";

const STATUSES: AssistantDraft["status"][] = ["waiting", "approved", "rejected"];
const text = (value: unknown, max: number) => String(value ?? "").trim().slice(0, max);
const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;

/** The customer's form as the server accepts it. Shared by /api/pakkekonsulent and /api/pakkeforslag. */
export type ParsedCustomer = ConsultantCustomer & { vehicleType: AssistantVehicleType; batteries: number | null; targetMinutes: number | null };

export function parseCustomer(input: unknown): ParsedCustomer | null {
  const body = record(input);
  if (!body) return null;
  const budget = Number(body.budget);
  if (typeof body.vehicleType !== "string" || !Object.prototype.hasOwnProperty.call(ASSISTANT_CATEGORIES, body.vehicleType)) return null;
  if (!Number.isFinite(budget) || budget <= 0) return null;
  const vehicleType = body.vehicleType as AssistantVehicleType;
  const needs = text(body.needs, 1000);
  // The form fields win; otherwise a count or time written in the description is used (FR-23).
  const fromText = parseBatteryRequest(needs);
  return {
    vehicleType,
    categoryLabel: ASSISTANT_CATEGORIES[vehicleType],
    // The menu wins; otherwise a type written in the description is used (FR-01 in 006).
    subcategory: text(body.subcategory, 60) || subcategoryFromText(needs, vehicleType),
    budget,
    experience: text(body.experience, 40),
    ageGroup: text(body.ageGroup, 40),
    needs,
    batteries: requestNumber(body.batteries, MAX_BATTERIES) ?? fromText.batteries,
    targetMinutes: requestNumber(body.targetMinutes, MAX_MINUTES) ?? fromText.minutes,
  };
}

/** The battery request for candidate building. */
export const batteryRequestOf = (customer: ParsedCustomer): BatteryRequest => ({ batteries: customer.batteries, minutes: customer.targetMinutes });

export type SuggestionInput = {
  source: AssistantDraft["source"];
  customer: ParsedCustomer;
  candidateId: string;
  title: string;
  summary: string;
  model: string;
  /** For a cart addition: the AI suggestion the package came from, if any (FR-17). */
  draftId: string;
};

/** Validates a save request from the package consultant. Returns an error text for the customer when it is not usable. */
export function parseSuggestionInput(input: unknown): SuggestionInput | string {
  const body = record(input);
  if (!body || (body.source !== "ai" && body.source !== "cart")) return "Ukjent type pakke.";
  const customer = parseCustomer(body.customer);
  if (!customer) return "Velg en kategori og oppgi et gyldig budsjett.";
  const candidateId = text(body.candidateId, 40);
  if (!candidateId) return "Mangler pakke.";
  const title = text(body.title, TITLE_MAX);
  const summary = text(body.summary, SUMMARY_MAX);
  if (body.source === "ai" && (!title || !summary)) return "AI-forslaget mangler tittel eller begrunnelse.";
  return {
    source: body.source,
    customer,
    candidateId,
    title,
    summary,
    model: body.source === "ai" ? text(body.model, 80) || "Ukjent modell" : NO_MODEL_LABEL,
    draftId: text(body.draftId, 64),
  };
}

/**
 * Builds the stored suggestion from the ranked packages the server recalculated itself (FR-18, FR-07 in 006).
 * Returns null when the package id is not among them, so a browser cannot save its own package or price.
 */
export function buildSuggestion(input: SuggestionInput, within: AssistantCandidate[], id: string, now: string): AssistantDraft | null {
  const selected = within.find((candidate) => candidate.id === input.candidateId);
  if (!selected || selected.total > input.customer.budget) return null;
  return {
    id,
    createdAt: now,
    source: input.source,
    model: input.model,
    title: input.title || selected.vehicleName.replace(/\s+/g, " ").trim().slice(0, TITLE_MAX),
    summary: input.summary,
    customer: { ...input.customer, vehicleName: selected.vehicleName },
    selectedCandidateId: selected.id,
    alternatives: within,
    status: "waiting",
    addedToCartAt: input.source === "cart" ? now : null,
  };
}

export type SuggestionPatch = Partial<Pick<AssistantDraft, "title" | "summary" | "selectedCandidateId" | "status">>;

/** Validates an admin change. The package can only be switched to one of the stored within-budget alternatives. */
export function parsePatch(input: unknown, draft: AssistantDraft): SuggestionPatch | string {
  const body = record(input);
  if (!body) return "Endringen kunne ikke leses.";
  const patch: SuggestionPatch = {};
  if ("title" in body) patch.title = text(body.title, TITLE_MAX);
  if ("summary" in body) patch.summary = text(body.summary, SUMMARY_MAX);
  if ("selectedCandidateId" in body) {
    const id = String(body.selectedCandidateId ?? "");
    if (!draft.alternatives.some((candidate) => candidate.id === id)) return "Pakken finnes ikke blant alternativene.";
    patch.selectedCandidateId = id;
  }
  if ("status" in body) {
    if (!STATUSES.includes(body.status as AssistantDraft["status"])) return "Ukjent status.";
    patch.status = body.status as AssistantDraft["status"];
  }
  if (!Object.keys(patch).length) return "Ingen endringer.";
  return patch;
}
