"use client";

import { useEffect, useState } from "react";
import { Check, Inbox, ShieldCheck, Trash2, X } from "lucide-react";
import { PackageCard, money } from "@/components/assistant-package";
import { sortByClosestToBudget } from "@/lib/package-candidates";
import { ASSISTANT_DRAFTS_KEY, type AssistantDraft } from "@/lib/local-assistant-types";

const labelClass = "block text-sm font-semibold text-[var(--ink)]";
const fieldClass = "mt-1.5 block w-full rounded-lg border border-[var(--line-strong)] bg-white px-3 py-2.5 text-base font-normal text-[var(--ink)] focus:border-[var(--blue)] focus:outline-none focus:ring-3 focus:ring-[rgb(17_107_160/.18)]";

const STATUS_STYLE: Record<AssistantDraft["status"], { label: string; className: string }> = {
  waiting: { label: "Venter på godkjenning", className: "bg-[var(--warn-bg)] text-[var(--warn-ink)]" },
  approved: { label: "Godkjent lokalt", className: "bg-[var(--ok-bg)] text-[var(--ok-ink)]" },
  rejected: { label: "Avvist", className: "bg-[var(--well-2)] text-[var(--ink-2)]" },
};

export default function AssistantReviewClient() {
  const [drafts, setDrafts] = useState<AssistantDraft[] | null>(null);
  const [filter, setFilter] = useState<"waiting" | "all">("waiting");

  useEffect(() => {
    try {
      setDrafts(JSON.parse(localStorage.getItem(ASSISTANT_DRAFTS_KEY) || "[]") as AssistantDraft[]);
    } catch {
      setDrafts([]);
    }
  }, []);

  function save(next: AssistantDraft[]) {
    localStorage.setItem(ASSISTANT_DRAFTS_KEY, JSON.stringify(next));
    setDrafts(next);
  }

  function update(id: string, patch: Partial<AssistantDraft>) {
    if (!drafts) return;
    save(drafts.map((draft) => draft.id === id ? { ...draft, ...patch } : draft));
  }

  function remove(id: string) {
    if (!drafts) return;
    save(drafts.filter((draft) => draft.id !== id));
  }

  if (drafts === null) return <main className="mx-auto max-w-4xl px-4 py-10 text-[var(--ink-2)]">Laster forslag …</main>;
  const visibleDrafts = drafts.filter((draft) => filter === "all" || draft.status === "waiting");
  const waiting = drafts.filter((draft) => draft.status === "waiting").length;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 text-[var(--ink)] md:px-6">
      <div className="mb-6 flex flex-wrap items-center gap-2 rounded-lg bg-[var(--ink)] px-4 py-2.5 text-sm text-white">
        <ShieldCheck size={16} aria-hidden />
        <strong className="font-semibold">Admin</strong>
        <span className="text-white/75">Intern side for Elefun-ansatte. Kundene ser ikke denne siden.</span>
      </div>
      <header className="mb-6">
        <h1 className="text-3xl md:text-4xl">Pakkeforslag fra pakkekonsulenten</h1>
        <p className="mt-2 max-w-3xl text-[17px] text-[var(--ink-2)]">Kvalitetskontroll av AI-tekstene kundene har fått. Rediger teksten, velg eventuelt en annen pakke innenfor budsjettet, og godkjenn eller avvis.</p>
      </header>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
        <p className="text-sm text-[var(--ink-2)]"><span className="price text-[var(--ink)]">{waiting}</span> {waiting === 1 ? "utkast venter" : "utkast venter"} på kontroll.</p>
        <label className="flex items-center gap-2 text-sm font-semibold">Vis
          <select value={filter} onChange={(e) => setFilter(e.target.value as "waiting" | "all")} className="rounded-lg border border-[var(--line-strong)] bg-white px-3 py-2 font-normal">
            <option value="waiting">Venter på godkjenning</option><option value="all">Alle forslag</option>
          </select>
        </label>
      </div>

      {visibleDrafts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--well)] p-8 text-center">
          <Inbox size={28} className="mx-auto mb-3 text-[var(--ink-3)]" aria-hidden />
          <h2 className="text-xl">Ingen forslag å vise</h2>
          <p className="mt-2 text-[var(--ink-2)]">AI-forslag fra pakkekonsulenten dukker opp her. I prototypen lagres de bare i denne nettleseren.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleDrafts.map((draft) => {
            const alternatives = sortByClosestToBudget(draft.alternatives, draft.customer.budget);
            const chosen = alternatives.find((candidate) => candidate.id === draft.selectedCandidateId) ?? alternatives[0];
            const status = STATUS_STYLE[draft.status];
            return (
              <article key={draft.id} className="rounded-xl border border-[var(--line)] bg-white p-5 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl">{draft.customer.categoryLabel}{draft.customer.subcategory ? ` · ${draft.customer.subcategory}` : ""}</h2>
                    <p className="mt-1 text-[13px] text-[var(--ink-3)]">{draft.model} · {new Date(draft.createdAt).toLocaleString("nb-NO")}</p>
                  </div>
                  <span className={`status ${status.className}`}>{status.label}</span>
                </div>

                <p className="mt-3 rounded-lg bg-[var(--well)] px-3 py-2 text-sm text-[var(--ink-2)]">
                  {draft.customer.experience} · {draft.customer.ageGroup} · maks <span className="price text-[var(--ink)]">{money(draft.customer.budget)}</span>
                  {draft.customer.needs && <><br />«{draft.customer.needs}»</>}
                </p>

                <div className="mt-4 grid gap-4">
                  <label className={labelClass}>Tittel
                    <input value={draft.title} maxLength={120} onChange={(e) => update(draft.id, { title: e.target.value })} className={fieldClass} />
                  </label>
                  <label className={labelClass}>Begrunnelse
                    <textarea value={draft.summary} maxLength={1000} rows={3} onChange={(e) => update(draft.id, { summary: e.target.value })} className={`${fieldClass} resize-y`} />
                  </label>
                  {alternatives.length > 1 && (
                    <label className={labelClass}>Pakke <span className="font-normal text-[var(--ink-3)]">(nærmest budsjettet først)</span>
                      <select value={chosen?.id ?? ""} onChange={(e) => update(draft.id, { selectedCandidateId: e.target.value })} className={fieldClass}>
                        {alternatives.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.vehicleName.replace(/\s+/g, " ").trim()} · {money(candidate.total)}</option>)}
                      </select>
                    </label>
                  )}
                </div>

                {chosen && <div className="mt-4"><PackageCard candidate={chosen} /></div>}

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-4">
                  <button type="button" onClick={() => update(draft.id, { status: "approved" })} className="btn-build btn-build-compact"><Check size={16} aria-hidden /> Godkjenn</button>
                  <button type="button" onClick={() => update(draft.id, { status: "rejected" })} className="btn-secondary !py-2 text-sm"><X size={16} aria-hidden /> Avvis</button>
                  <button type="button" onClick={() => remove(draft.id)} className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-[var(--ink-3)] hover:bg-[var(--well)] hover:text-[#c42b22]"><Trash2 size={15} aria-hidden /> Slett</button>
                </div>
                <p className="mt-3 text-xs text-[var(--ink-3)]">Statusen lagres bare i denne nettleseren og publiserer ikke pakken.</p>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
