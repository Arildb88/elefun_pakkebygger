import { loadCatalog } from "@/lib/catalog";
import { ASSISTANT_CATEGORIES, type AssistantVehicleType } from "@/lib/assistant-categories";
import { makeCategoryCandidates, splitByBudget } from "@/lib/package-candidates";
import { buildConsultantPrompt, promptOptions } from "@/lib/package-prompt";
import type { ConsultantCustomer, ConsultantResponse } from "@/lib/local-assistant-types";

export const dynamic = "force-dynamic";

type RequestBody = {
  vehicleType: string;
  subcategory: string;
  budget: number;
  experience: string;
  ageGroup: string;
  needs: string;
};

function reply(body: ConsultantResponse, status = 200) {
  return Response.json(body, { status });
}

/**
 * Finds the compatibility-checked packages within the customer's budget and returns them with a ready prompt.
 * The language model runs in the customer's browser; this server only does the cheap, deterministic part.
 */
export async function POST(request: Request) {
  let body: RequestBody;
  try {
    body = await request.json() as RequestBody;
  } catch {
    return reply({ status: "error", error: "Forespørselen kunne ikke leses." }, 400);
  }

  const budget = Number(body.budget);
  if (typeof body.vehicleType !== "string" || !Object.prototype.hasOwnProperty.call(ASSISTANT_CATEGORIES, body.vehicleType) || !Number.isFinite(budget) || budget <= 0) {
    return reply({ status: "error", error: "Velg en kategori og oppgi et gyldig budsjett." }, 400);
  }

  const vehicleType = body.vehicleType as AssistantVehicleType;
  const customer: ConsultantCustomer = {
    vehicleType,
    categoryLabel: ASSISTANT_CATEGORIES[vehicleType],
    subcategory: String(body.subcategory ?? "").slice(0, 60),
    budget,
    experience: String(body.experience ?? "").slice(0, 40),
    ageGroup: String(body.ageGroup ?? "").slice(0, 40),
    needs: String(body.needs ?? "").slice(0, 1000),
  };

  const products = await loadCatalog();
  const candidates = makeCategoryCandidates(products, vehicleType, customer.subcategory);
  const { within, cheapest } = splitByBudget(candidates, budget);
  if (!cheapest) {
    return reply({ status: "error", error: "Fant ingen pakker med gjennomgått kompatibilitet i denne kategorien og underkategorien." }, 422);
  }

  // The budget is absolute: no package above it is suggested, only the lowest price is reported.
  if (!within.length) {
    return reply({ status: "over-budget", customer, minimumTotal: cheapest.total, cheapest });
  }

  const options = promptOptions(within, products);
  return reply({
    status: "ok",
    customer,
    candidates: within,
    prompt: buildConsultantPrompt(customer, options),
    // The browser model is limited to exactly these ids by a JSON schema (FR-06).
    optionIds: options.map((option) => option.id),
  });
}
