import { loadCatalog } from "@/lib/catalog";
import { makeCategoryCandidates, splitByBudget } from "@/lib/package-candidates";
import { batteryRequestOf, buildSuggestion, parseSuggestionInput } from "@/lib/package-suggestions";
import { StoreUnavailableError, getSuggestion, insertSuggestion, listSuggestions, updateSuggestion } from "@/lib/package-store";

export const dynamic = "force-dynamic";

function failure(reason: unknown) {
  if (reason instanceof StoreUnavailableError) return Response.json({ error: reason.message }, { status: 503 });
  return Response.json({ error: "Pakken kunne ikke lagres på serveren." }, { status: 500 });
}

/** Admin page: every stored package, newest first. */
export async function GET() {
  try {
    return Response.json({ suggestions: await listSuggestions() });
  } catch (reason) {
    return failure(reason);
  }
}

/** Package consultant: stores a finished AI suggestion or a package the customer put in the cart (FR-17). */
export async function POST(request: Request) {
  let input;
  try {
    input = parseSuggestionInput(await request.json());
  } catch {
    return Response.json({ error: "Forespørselen kunne ikke leses." }, { status: 400 });
  }
  if (typeof input === "string") return Response.json({ error: input }, { status: 400 });

  try {
    // The cart addition of an AI suggestion's own package marks that suggestion instead of adding a row.
    if (input.source === "cart" && input.draftId) {
      const existing = await getSuggestion(input.draftId);
      if (existing?.source === "ai" && existing.selectedCandidateId === input.candidateId) {
        if (!existing.addedToCartAt) await updateSuggestion(existing.id, { addedToCartAt: new Date().toISOString() });
        return Response.json({ id: existing.id });
      }
    }

    // Never trust the browser's package or price: recalculate from the catalog (FR-18).
    const products = await loadCatalog();
    const { within } = splitByBudget(makeCategoryCandidates(products, input.customer.vehicleType, input.customer.subcategory, batteryRequestOf(input.customer)), input.customer.budget);
    const draft = buildSuggestion(input, within, crypto.randomUUID(), new Date().toISOString());
    if (!draft) return Response.json({ error: "Pakken finnes ikke innenfor budsjettet." }, { status: 422 });
    await insertSuggestion(draft);
    return Response.json({ id: draft.id }, { status: 201 });
  } catch (reason) {
    return failure(reason);
  }
}
