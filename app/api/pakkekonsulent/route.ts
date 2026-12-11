import { loadCatalog } from "@/lib/catalog";
import { findPackages } from "@/lib/package-candidates";
import { buildConsultantPrompt, promptOptions } from "@/lib/package-prompt";
import { batteryRequestOf, parseCustomer } from "@/lib/package-suggestions";
import type { ConsultantResponse } from "@/lib/local-assistant-types";

export const dynamic = "force-dynamic";

function reply(body: ConsultantResponse, status = 200) {
  return Response.json(body, { status });
}

/**
 * Finds the three best compatibility-checked packages within the customer's budget and returns them with a ready prompt.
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

  const products = await loadCatalog();
  const found = findPackages(products, customer, batteryRequestOf(customer));
  if (found.status === "none") {
    return reply({ status: "error", error: "Fant ingen pakker som er kontrollert i denne kategorien." }, 422);
  }

  // The budget is absolute: no package above it is suggested, only the lowest price is reported.
  if (found.status === "over-budget") {
    return reply({ status: "over-budget", customer, minimumTotal: found.cheapest.total, cheapest: found.cheapest });
  }

  // The model only explains first place; the order and prices come from the server (FR-05 in 006).
  const options = promptOptions(found.podium.slice(0, 1), products);
  return reply({
    status: "ok",
    customer,
    candidates: found.podium,
    notice: found.notice,
    prompt: buildConsultantPrompt(customer, options),
    // The browser model is limited to exactly these ids by a JSON schema (FR-06).
    optionIds: options.map((option) => option.id),
  });
}
