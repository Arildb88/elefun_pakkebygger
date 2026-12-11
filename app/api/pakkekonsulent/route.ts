import { loadCatalog } from "@/lib/catalog";
import { makeCategoryCandidates, splitByBudget } from "@/lib/package-candidates";
import { buildConsultantPrompt, promptOptions } from "@/lib/package-prompt";
import { batteryRequestOf, parseCustomer } from "@/lib/package-suggestions";
import type { ConsultantResponse } from "@/lib/local-assistant-types";

export const dynamic = "force-dynamic";

function reply(body: ConsultantResponse, status = 200) {
  return Response.json(body, { status });
}

/**
 * Finds the compatibility-checked packages within the customer's budget and returns them with a ready prompt.
 * The language model runs in the customer's browser; this server only does the cheap, deterministic part.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return reply({ status: "error", error: "Forespørselen kunne ikke leses." }, 400);
  }

  const customer = parseCustomer(body);
  if (!customer) {
    return reply({ status: "error", error: "Velg en kategori og oppgi et gyldig budsjett." }, 400);
  }
  const { vehicleType, budget } = customer;

  const products = await loadCatalog();
  const candidates = makeCategoryCandidates(products, vehicleType, customer.subcategory, batteryRequestOf(customer));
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
