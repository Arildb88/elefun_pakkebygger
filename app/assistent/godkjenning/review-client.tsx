"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Check, CircleAlert, Trash2, X } from "lucide-react";
import { AddPackageToCart } from "@/components/assistant-package-actions";
import { ASSISTANT_DRAFTS_KEY, type AssistantCandidate, type AssistantDraft } from "@/lib/local-assistant-types";

const money = (value: number) => new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 }).format(value) + " kr";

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

  if (drafts === null) return <main className="mx-auto max-w-6xl px-4 py-10">Laster forslag …</main>;
  const visibleDrafts = drafts.filter((draft) => filter === "all" || draft.status === "waiting");

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-8">
      <a href="/assistent" className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-[#116ba0] hover:underline"><ArrowLeft size={16} /> Til pakkekonsulenten</a>
      <div className="mb-7 rounded-2xl bg-[#116ba0] p-6 text-white md:p-9">
        <p className="text-sm font-bold uppercase tracking-wide text-white/75">Manuell kontroll</p>
        <h1 className="mt-2 text-3xl font-bold md:text-4xl">Forslag til godkjenning</h1>
        <p className="mt-3 max-w-3xl text-white/90">Les AI-forslagene, rediger tittel og begrunnelse, og velg et annet kompatibilitetskontrollert pakkealternativ før du godkjenner eller avviser.</p>
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">{drafts.filter((draft) => draft.status === "waiting").length} utkast venter på kontroll.</p>
        <label className="text-sm font-semibold">Visning{" "}
          <select value={filter} onChange={(e) => setFilter(e.target.value as "waiting" | "all")} className="ml-2 rounded-lg border border-slate-300 bg-white px-3 py-2">
            <option value="waiting">Venter på godkjenning</option><option value="all">Alle forslag</option>
          </select>
        </label>
      </div>

      {visibleDrafts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
          <CircleAlert size={30} className="mx-auto mb-3 text-slate-500" />
          <h2 className="text-xl font-bold text-slate-900">Ingen forslag å vise</h2>
          <p className="mt-2 text-slate-600">Lag et forslag i pakkekonsulenten. Utkastene lagres lokalt i denne nettleseren.</p>
          <a href="/assistent" className="mt-4 inline-flex rounded-lg bg-[#116ba0] px-4 py-3 font-bold text-white">Lag et forslag</a>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleDrafts.map((draft) => {
            const chosen = draft.alternatives.find((candidate) => candidate.id === draft.selectedCandidateId) ?? draft.alternatives[0];
            return (
              <article key={draft.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="text-xs font-bold uppercase tracking-wide text-[#116ba0]">Utkast fra {draft.model} · {new Date(draft.createdAt).toLocaleString("nb-NO")}</p><h2 className="mt-1 text-xl font-bold">{chosen?.vehicleName ?? draft.customer.vehicleName}</h2><p className="text-sm text-slate-600">{draft.customer.categoryLabel}{draft.customer.subcategory ? ` · ${draft.customer.subcategory}` : ""}</p></div>
                  <span className={draft.status === "waiting" ? "rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-950" : draft.status === "approved" ? "rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-950" : "rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-800"}>
                    {draft.status === "waiting" ? "Venter på godkjenning" : draft.status === "approved" ? "Godkjent lokalt" : "Avvist"}
                  </span>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <label className="block text-sm font-semibold text-slate-800">Tittel
                    <input value={draft.title} maxLength={120} onChange={(e) => update(draft.id, { title: e.target.value })} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2 text-base" />
                  </label>
                  <label className="block text-sm font-semibold text-slate-800">Begrunnelse fra språkmodellen
                    <textarea value={draft.summary} maxLength={1000} rows={4} onChange={(e) => update(draft.id, { summary: e.target.value })} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-normal" />
                  </label>
                </div>

                <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm">
                  <p><strong>Kundens rammer:</strong> {draft.customer.experience} · {draft.customer.ageGroup} · maks {money(draft.customer.budget)}</p>
                  {draft.customer.needs && <p className="mt-1"><strong>Behov:</strong> {draft.customer.needs}</p>}
                </div>

                {draft.alternatives.length > 1 && (
                  <label className="mt-5 block text-sm font-semibold text-slate-800">Pakkealternativ
                    <select value={chosen?.id ?? ""} onChange={(e) => update(draft.id, { selectedCandidateId: e.target.value })} className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base">
                      {draft.alternatives.map((candidate, index) => <option key={candidate.id} value={candidate.id}>Alternativ {index + 1}: {candidate.vehicleName} · {money(candidate.total)} · {candidate.compatibility === "CONFIRMED" ? "bekreftet" : "gjennomgått"}</option>)}
                    </select>
                  </label>
                )}

                {chosen && <PackageCard candidate={chosen} />}
                <div className="mt-5 flex flex-wrap gap-2">
                  {chosen && <AddPackageToCart candidate={chosen} />}
                  <button type="button" onClick={() => update(draft.id, { status: "approved" })} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 font-bold text-white hover:bg-emerald-800"><Check size={18} /> Godkjenn utkast</button>
                  <button type="button" onClick={() => update(draft.id, { status: "rejected" })} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-3 font-bold text-slate-800 hover:bg-slate-100"><X size={18} /> Avvis</button>
                  <button type="button" onClick={() => remove(draft.id)} className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-3 font-semibold text-red-800 hover:bg-red-50"><Trash2 size={18} /> Slett utkast</button>
                </div>
                <p className="mt-3 text-xs text-slate-500">Statusen lagres bare i denne nettleseren. Godkjenningen publiserer ikke pakken i nettbutikken eller pakkegeneratoren.</p>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

function PackageCard({ candidate }: { candidate: AssistantCandidate }) {
  return (
    <div className="mt-5 rounded-xl border border-sky-200 bg-sky-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold text-slate-900">Innhold i valgt pakke</h3><span className="text-sm font-bold">{money(candidate.total)}</span></div>
      <ul className="mt-3 divide-y divide-sky-200">
        {candidate.lines.map((line) => <li key={line.productId} className="flex justify-between gap-3 py-2 text-sm"><span>{line.name}{line.quantity > 1 ? ` × ${line.quantity}` : ""}</span><span className="shrink-0">{money(line.price * line.quantity)}</span></li>)}
      </ul>
      <p className="mt-2 text-xs text-sky-950">Kompatibilitet: {candidate.compatibility === "CONFIRMED" ? "bekreftet av kilde" : "regelbasert, gjennomgått"} · {candidate.evidence.join(" · ")}</p>
    </div>
  );
}
