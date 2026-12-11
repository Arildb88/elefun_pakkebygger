"use client";

import { useEffect, useState } from "react";
import { Check, CircleCheck, Clock, Inbox, Package, RefreshCw, ShieldCheck, ShoppingCart, Trash2, TriangleAlert, X } from "lucide-react";
import { PackageCard, money } from "@/components/assistant-package";
import { sortByClosestToBudget } from "@/lib/package-candidates";
import type { AssistantDraft } from "@/lib/local-assistant-types";

const labelClass = "block text-sm font-semibold text-[var(--ink)]";
const fieldClass = "mt-1.5 block w-full rounded-lg border border-[var(--line-strong)] bg-white px-3 py-2.5 text-base font-normal text-[var(--ink)] focus:border-[var(--blue)] focus:outline-none focus:ring-3 focus:ring-[rgb(17_107_160/.18)]";

const STATUS_STYLE: Record<AssistantDraft["status"], { label: string; className: string }> = {
  waiting: { label: "Venter på godkjenning", className: "bg-[var(--warn-bg)] text-[var(--warn-ink)]" },
  approved: { label: "Godkjent", className: "bg-[var(--ok-bg)] text-[var(--ok-ink)]" },
  rejected: { label: "Avvist", className: "bg-[var(--well-2)] text-[var(--ink-2)]" },
};

type Filter = "waiting" | "approved" | "cart" | "all";
type Editable = Partial<Pick<AssistantDraft, "title" | "summary" | "selectedCandidateId" | "status">>;

const FILTER_TITLE: Record<Filter, string> = {
  all: "Alle pakker",
  cart: "Pakker lagt i handlevogn",
  waiting: "AI-forslag som ikke er gjennomgått",
  approved: "Godkjente AI-forslag",
};

const inCart = (draft: AssistantDraft) => draft.source === "cart" || !!draft.addedToCartAt;
const matches: Record<Filter, (draft: AssistantDraft) => boolean> = {
  waiting: (draft) => draft.source === "ai" && draft.status === "waiting",
  approved: (draft) => draft.source === "ai" && draft.status === "approved",
  cart: inCart,
  all: () => true,
};

async function readError(response: Response, fallback: string) {
  try {
    const body = await response.json() as { error?: string };
    return body.error || fallback;
  } catch {
    return fallback;
  }
}

type Loaded = { suggestions: AssistantDraft[] } | { error: string };

async function fetchSuggestions(): Promise<Loaded> {
  try {
    const response = await fetch("/api/pakkeforslag", { cache: "no-store" });
    if (!response.ok) return { error: await readError(response, "Kunne ikke hente pakkene fra serveren.") };
    return await response.json() as { suggestions: AssistantDraft[] };
  } catch {
    return { error: "Kunne ikke hente pakkene fra serveren." };
  }
}

/** Internal admin page: finished packages stored on the server (FR-16, FR-17). No cart here. */
export default function AssistantReviewClient() {
  const [drafts, setDrafts] = useState<AssistantDraft[] | null>(null);
  const [filter, setFilter] = useState<Filter>("waiting");
  const [error, setError] = useState("");

  function apply(result: Loaded) {
    if ("error" in result) {
      setDrafts((current) => current ?? []);
      setError(result.error);
    } else {
      setDrafts(result.suggestions);
      setError("");
    }
  }

  const load = () => fetchSuggestions().then(apply);

  useEffect(() => {
    let active = true;
    fetchSuggestions().then((result) => active && apply(result));
    return () => { active = false; };
  }, []);

  /** Changes the screen at once; `persist` false is for typing, which is saved when the field loses focus. */
  async function update(id: string, patch: Editable, persist = true) {
    setDrafts((current) => current?.map((draft) => draft.id === id ? { ...draft, ...patch } : draft) ?? current);
    if (!persist) return;
    const response = await fetch(`/api/pakkeforslag/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    setError(response?.ok ? "" : response ? await readError(response, "Endringen ble ikke lagret.") : "Endringen ble ikke lagret. Ingen kontakt med serveren.");
  }

  async function remove(id: string) {
    const response = await fetch(`/api/pakkeforslag/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
    if (!response?.ok) {
      setError("Pakken ble ikke slettet.");
      return;
    }
    setDrafts((current) => current?.filter((draft) => draft.id !== id) ?? current);
  }

  const visibleDrafts = (drafts ?? []).filter(matches[filter]);
  const count = (key: Filter) => (drafts ?? []).filter(matches[key]).length;
  const stats: { key: Filter; label: string; icon: typeof Inbox }[] = [
    { key: "all", label: "Pakker generert", icon: Package },
    { key: "cart", label: "Lagt i handlevogn", icon: ShoppingCart },
    { key: "waiting", label: "Ikke gjennomgått", icon: Clock },
    { key: "approved", label: "Godkjent", icon: CircleCheck },
  ];

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 text-[var(--ink)] md:px-6">
      <div className="mb-6 flex flex-wrap items-center gap-2 rounded-lg bg-[var(--ink)] px-4 py-2.5 text-sm text-white">
        <ShieldCheck size={16} aria-hidden />
        <strong className="font-semibold">Admin</strong>
        <span className="text-white/75">Intern side for Elefun-ansatte. Kundene ser ikke denne siden.</span>
      </div>
      <header className="mb-6">
        <h1 className="text-3xl md:text-4xl">Pakker fra pakkekonsulenten</h1>
        <p className="mt-2 max-w-3xl text-[17px] text-[var(--ink-2)]">AI-forslag kundene har fått og pakker de har lagt i handlevognen, lagret på serveren. Kontroller AI-teksten, velg eventuelt en annen pakke innenfor budsjettet, og godkjenn eller avvis.</p>
      </header>

      <section aria-label="Oversikt" className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(({ key, label, icon: Icon }) => (
          <button key={key} type="button" onClick={() => setFilter(key)} aria-pressed={filter === key}
            className={`rounded-xl border bg-white p-4 text-left transition-colors hover:border-[var(--blue)] ${filter === key ? "border-[var(--blue)] !bg-[var(--blue)] text-white shadow-md" : "border-[var(--line)]"}`}>
            <span className={`flex items-center gap-1.5 text-sm font-semibold ${filter === key ? "text-white" : "text-[var(--ink-2)]"}`}><Icon size={16} aria-hidden />{label}</span>
            <span className={`price mt-2 block text-3xl ${filter === key ? "text-white" : "text-[var(--ink)]"}`}>{drafts === null ? "–" : count(key)}</span>
          </button>
        ))}
      </section>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
        <h2 className="text-xl" aria-live="polite">Viser: {FILTER_TITLE[filter]} <span className="price text-[var(--ink-3)]">({drafts === null ? "–" : visibleDrafts.length})</span></h2>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm font-semibold">Vis
            <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)} className="rounded-lg border border-[var(--line-strong)] bg-white px-3 py-2 font-normal">
              <option value="waiting">AI-forslag som venter</option>
              <option value="approved">Godkjente</option>
              <option value="cart">Lagt i handlevogn</option>
              <option value="all">Alle</option>
            </select>
          </label>
          <button type="button" onClick={() => void load()} className="btn-secondary !py-2 text-sm"><RefreshCw size={15} aria-hidden /> Oppdater</button>
        </div>
      </div>

      {error && <p role="alert" className="note note-warn mb-5"><TriangleAlert size={18} aria-hidden />{error}</p>}

      {drafts === null ? (
        <p className="text-[var(--ink-2)]">Henter pakker …</p>
      ) : visibleDrafts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--well)] p-8 text-center">
          <Inbox size={28} className="mx-auto mb-3 text-[var(--ink-3)]" aria-hidden />
          <h2 className="text-xl">Ingen pakker å vise</h2>
          <p className="mt-2 text-[var(--ink-2)]">AI-forslag og handlevognpakker fra pakkekonsulenten dukker opp her.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleDrafts.map((draft) => {
            const alternatives = sortByClosestToBudget(draft.alternatives, draft.customer.budget);
            const chosen = alternatives.find((candidate) => candidate.id === draft.selectedCandidateId) ?? alternatives[0];
            const status = STATUS_STYLE[draft.status];
            const ai = draft.source === "ai";
            return (
              <article key={draft.id} className="rounded-xl border border-[var(--line)] bg-white p-5 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl">{draft.customer.categoryLabel}{draft.customer.subcategory ? ` · ${draft.customer.subcategory}` : ""}</h2>
                    <p className="mt-1 text-[13px] text-[var(--ink-3)]">{ai ? draft.model : "Uten AI-tekst"} · {new Date(draft.createdAt).toLocaleString("nb-NO")}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {inCart(draft) && <span className="status bg-[var(--well-2)] text-[var(--ink)]"><ShoppingCart size={13} className="mr-1" aria-hidden />Lagt i handlevogn</span>}
                    {ai && <span className={`status ${status.className}`}>{status.label}</span>}
                  </div>
                </div>

                <p className="mt-3 rounded-lg bg-[var(--well)] px-3 py-2 text-sm text-[var(--ink-2)]">
                  {draft.customer.experience} · {draft.customer.ageGroup} · maks <span className="price text-[var(--ink)]">{money(draft.customer.budget)}</span>
                  {draft.customer.batteries ? <> · ønsker <span className="price text-[var(--ink)]">{draft.customer.batteries}</span> batterier</> : null}
                  {draft.customer.targetMinutes ? <> · ønsker <span className="price text-[var(--ink)]">{draft.customer.targetMinutes}</span> min</> : null}
                  {draft.customer.needs && <><br />«{draft.customer.needs}»</>}
                </p>

                {ai && (
                  <div className="mt-4 grid gap-4">
                    <label className={labelClass}>Tittel
                      <input value={draft.title} maxLength={120} onChange={(e) => void update(draft.id, { title: e.target.value }, false)} onBlur={(e) => void update(draft.id, { title: e.target.value })} className={fieldClass} />
                    </label>
                    <label className={labelClass}>Begrunnelse
                      <textarea value={draft.summary} maxLength={1000} rows={3} onChange={(e) => void update(draft.id, { summary: e.target.value }, false)} onBlur={(e) => void update(draft.id, { summary: e.target.value })} className={`${fieldClass} resize-y`} />
                    </label>
                    {alternatives.length > 1 && (
                      <label className={labelClass}>Pakke <span className="font-normal text-[var(--ink-3)]">(nærmest budsjettet først)</span>
                        <select value={chosen?.id ?? ""} onChange={(e) => void update(draft.id, { selectedCandidateId: e.target.value })} className={fieldClass}>
                          {alternatives.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.vehicleName.replace(/\s+/g, " ").trim()} · {money(candidate.total)}</option>)}
                        </select>
                      </label>
                    )}
                  </div>
                )}

                {chosen && <div className="mt-4"><PackageCard candidate={chosen} /></div>}

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-4">
                  {ai && <>
                    <button type="button" onClick={() => void update(draft.id, { status: "approved" })} className="btn-build btn-build-compact"><Check size={16} aria-hidden /> Godkjenn</button>
                    <button type="button" onClick={() => void update(draft.id, { status: "rejected" })} className="btn-secondary !py-2 text-sm"><X size={16} aria-hidden /> Avvis</button>
                  </>}
                  <button type="button" onClick={() => void remove(draft.id)} className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-[var(--ink-3)] hover:bg-[var(--well)] hover:text-[#c42b22]"><Trash2 size={15} aria-hidden /> Slett</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
