import "server-only";
import { env } from "cloudflare:workers";
import type { AssistantDraft } from "@/lib/local-assistant-types";
import type { SuggestionPatch } from "@/lib/package-suggestions";

/**
 * Finished packages from the package consultant, stored in the server's SQLite database (FR-17).
 * On the NAS this is wrangler's local D1, kept in the `wrangler-state` volume, so it survives rebuilds.
 */
export class StoreUnavailableError extends Error {}

const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS package_suggestions (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  source TEXT NOT NULL,
  model TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  customer_json TEXT NOT NULL,
  selected_candidate_id TEXT NOT NULL,
  alternatives_json TEXT NOT NULL,
  status TEXT NOT NULL,
  added_to_cart_at TEXT
)`;

const LIST_LIMIT = 500;

async function table() {
  const db = env.DB;
  if (!db) throw new StoreUnavailableError("Databasen er ikke tilgjengelig på serveren.");
  await db.prepare(CREATE_TABLE).run();
  return db;
}

function fromRow(row: Record<string, unknown>): AssistantDraft {
  return {
    id: String(row.id),
    createdAt: String(row.created_at),
    source: row.source === "cart" ? "cart" : "ai",
    model: String(row.model),
    title: String(row.title),
    summary: String(row.summary),
    customer: JSON.parse(String(row.customer_json)),
    selectedCandidateId: String(row.selected_candidate_id),
    alternatives: JSON.parse(String(row.alternatives_json)),
    status: row.status as AssistantDraft["status"],
    addedToCartAt: row.added_to_cart_at ? String(row.added_to_cart_at) : null,
  };
}

export async function listSuggestions(): Promise<AssistantDraft[]> {
  const db = await table();
  const result = await db.prepare("SELECT * FROM package_suggestions ORDER BY created_at DESC LIMIT ?").bind(LIST_LIMIT).all<Record<string, unknown>>();
  return result.results.map(fromRow);
}

export async function getSuggestion(id: string): Promise<AssistantDraft | null> {
  const db = await table();
  const row = await db.prepare("SELECT * FROM package_suggestions WHERE id = ?").bind(id).first<Record<string, unknown>>();
  return row ? fromRow(row) : null;
}

export async function insertSuggestion(draft: AssistantDraft) {
  const db = await table();
  await db.prepare(
    "INSERT INTO package_suggestions (id, created_at, source, model, title, summary, customer_json, selected_candidate_id, alternatives_json, status, added_to_cart_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).bind(
    draft.id, draft.createdAt, draft.source, draft.model, draft.title, draft.summary,
    JSON.stringify(draft.customer), draft.selectedCandidateId, JSON.stringify(draft.alternatives), draft.status, draft.addedToCartAt,
  ).run();
}

const COLUMNS: Record<keyof SuggestionPatch | "addedToCartAt", string> = {
  title: "title",
  summary: "summary",
  selectedCandidateId: "selected_candidate_id",
  status: "status",
  addedToCartAt: "added_to_cart_at",
};

export async function updateSuggestion(id: string, patch: SuggestionPatch & { addedToCartAt?: string }) {
  const entries = (Object.keys(patch) as (keyof typeof COLUMNS)[]).filter((key) => key in COLUMNS);
  if (!entries.length) return;
  const db = await table();
  await db.prepare(`UPDATE package_suggestions SET ${entries.map((key) => `${COLUMNS[key]} = ?`).join(", ")} WHERE id = ?`)
    .bind(...entries.map((key) => patch[key] as string), id)
    .run();
}

export async function deleteSuggestion(id: string) {
  const db = await table();
  await db.prepare("DELETE FROM package_suggestions WHERE id = ?").bind(id).run();
}
