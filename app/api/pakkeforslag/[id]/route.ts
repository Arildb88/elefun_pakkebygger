import { parsePatch } from "@/lib/package-suggestions";
import { StoreUnavailableError, deleteSuggestion, getSuggestion, updateSuggestion } from "@/lib/package-store";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

function failure(reason: unknown) {
  if (reason instanceof StoreUnavailableError) return Response.json({ error: reason.message }, { status: 503 });
  return Response.json({ error: "Endringen kunne ikke lagres på serveren." }, { status: 500 });
}

/** Admin page: edit text, switch to another stored alternative, approve or reject. */
export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  try {
    const draft = await getSuggestion(id);
    if (!draft) return Response.json({ error: "Fant ikke pakken." }, { status: 404 });
    let patch;
    try {
      patch = parsePatch(await request.json(), draft);
    } catch {
      return Response.json({ error: "Endringen kunne ikke leses." }, { status: 400 });
    }
    if (typeof patch === "string") return Response.json({ error: patch }, { status: 400 });
    await updateSuggestion(id, patch);
    return Response.json({ suggestion: { ...draft, ...patch } });
  } catch (reason) {
    return failure(reason);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  try {
    await deleteSuggestion(id);
    return new Response(null, { status: 204 });
  } catch (reason) {
    return failure(reason);
  }
}
