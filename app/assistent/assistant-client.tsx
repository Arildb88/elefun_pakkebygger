"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Check, ChevronDown, Cpu, Download, FlaskConical, Info, LoaderCircle, Sparkles, TriangleAlert } from "lucide-react";
import { AddPackageToCart, PackageCard, PackageList, money } from "@/components/assistant-package";
import type { CatalogProduct } from "@/lib/catalog-types";
import { ASSISTANT_CATEGORIES, getVehicleSubcategories } from "@/lib/assistant-categories";
import { rules } from "@/lib/compatibility";
import { type AssistantCandidate, type AssistantDraft, type ConsultantCustomer, type ConsultantResponse } from "@/lib/local-assistant-types";
import {
  availableModels,
  checkBrowserSupport,
  defaultModelFor,
  findModel,
  isModelCached,
  loadModel,
  modelSourceUrl,
  type BrowserModel,
  type BrowserSupport,
} from "@/lib/browser-llm";

type OkResult = Extract<ConsultantResponse, { status: "ok" }>;
type OverBudget = Extract<ConsultantResponse, { status: "over-budget" }>;
type ModelState = "unknown" | "not-downloaded" | "cached" | "loading" | "ready" | "error";

const MAX_ATTEMPTS = 2;

// Calm, DESIGN.md-tinted form styles shared by every field on the page.
const labelClass = "block text-sm font-semibold text-[var(--ink)]";
const fieldClass = "mt-1.5 block w-full rounded-lg border border-[var(--line-strong)] bg-white px-3 py-2.5 text-base font-normal text-[var(--ink)] focus:border-[var(--blue)] focus:outline-none focus:ring-3 focus:ring-[rgb(17_107_160/.18)]";
const hintClass = "mt-1 block text-[13px] font-normal text-[var(--ink-3)]";

/** Asks the browser model to pick among the server's packages; anything outside that list is rejected (FR-06). */
async function draftFromModel(result: OkResult, model: BrowserModel, onProgress: (progress: number, text: string) => void): Promise<AssistantDraft> {
  const engine = await loadModel(model, onProgress);
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let answer;
    try {
      answer = await engine.generate(result.prompt, result.optionIds);
    } catch {
      continue;
    }
    const selected = result.candidates.find((candidate) => candidate.id === String(answer.candidateId ?? ""));
    if (!selected || selected.total > result.customer.budget) continue;
    if (typeof answer.title !== "string" || typeof answer.summary !== "string" || !answer.title.trim() || !answer.summary.trim()) continue;
    return {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      source: "ai",
      model: model.id,
      title: answer.title.slice(0, 120),
      summary: answer.summary.slice(0, 1000),
      customer: { ...result.customer, vehicleName: selected.vehicleName },
      selectedCandidateId: selected.id,
      alternatives: result.candidates,
      status: "waiting",
      addedToCartAt: null,
    };
  }
  throw new Error("AI-en klarte ikke å skrive en forklaring. Prøv på nytt, eller velg den større modellen. Du kan også velge blant pakkene selv.");
}

/** Saves a finished package on the server. Failing to save never blocks the customer; returns the stored id. */
async function storePackage(body: Record<string, unknown>): Promise<string | null> {
  try {
    const response = await fetch("/api/pakkeforslag", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    });
    if (!response.ok) return null;
    const result = await response.json() as { id?: string };
    return result.id ?? null;
  } catch {
    return null;
  }
}

export default function AssistantClient({ products }: { products: CatalogProduct[] }) {
  const vehicles = useMemo(
    () => products.filter((product) => product.kind === "vehicle" && !!rules[product.id]),
    [products],
  );
  const categories = useMemo(
    () => (Object.keys(ASSISTANT_CATEGORIES) as (keyof typeof ASSISTANT_CATEGORIES)[])
      .filter((type) => vehicles.some((vehicle) => vehicle.vehicleType === type)),
    [vehicles],
  );
  const [vehicleType, setVehicleType] = useState<string>(categories[0] ?? "");
  const categoryVehicles = vehicles.filter((vehicle) => vehicle.vehicleType === vehicleType);
  const subcategories = [...new Set(categoryVehicles.flatMap((vehicle) => getVehicleSubcategories(vehicle, products)))].sort((a, b) => a.localeCompare(b, "nb"));
  const [subcategory, setSubcategory] = useState("");
  const [budget, setBudget] = useState("5000");
  const [experience, setExperience] = useState("Nybegynner");
  const [ageGroup, setAgeGroup] = useState("Voksen");
  const [needs, setNeeds] = useState("");
  const [batteries, setBatteries] = useState("");
  const [targetMinutes, setTargetMinutes] = useState("");

  const [support, setSupport] = useState<BrowserSupport | null>(null);
  const [modelId, setModelId] = useState("");
  const [modelState, setModelState] = useState<ModelState>("unknown");
  const [progress, setProgress] = useState({ value: 0, text: "" });

  const [phase, setPhase] = useState<"" | "searching" | "writing">("");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<AssistantDraft | null>(null);
  const [overBudget, setOverBudget] = useState<OverBudget | null>(null);
  const [showCheapest, setShowCheapest] = useState(false);
  // Packages found while the model was not available yet; used when the customer downloads it.
  const [pending, setPending] = useState<OkResult | null>(null);
  // The three ranked packages and the note about them, kept after an AI text is written (FR-02, FR-03 in 006).
  const [notice, setNotice] = useState<string | null>(null);
  const loadedModel = useRef<string | null>(null);
  // Server id of the stored AI suggestion, so adding its package to the cart marks the same row.
  const [savedDraftId, setSavedDraftId] = useState<string | null>(null);

  const modelUsable = modelState === "cached" || modelState === "ready";
  const busy = phase !== "" || modelState === "loading";

  useEffect(() => {
    let active = true;
    checkBrowserSupport().then((result) => {
      if (!active) return;
      setSupport(result);
      setModelId(defaultModelFor(result).id);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!support?.ok || !modelId) return;
    let active = true;
    if (loadedModel.current === modelId) {
      setModelState("ready");
    } else {
      setModelState("unknown");
      isModelCached(findModel(modelId)).then((cached) => active && setModelState(cached ? "cached" : "not-downloaded"));
    }
    return () => { active = false; };
  }, [modelId, support]);

  function changeCategory(value: string) {
    setVehicleType(value);
    setSubcategory("");
  }

  const reportProgress = (value: number, text: string) => setProgress({ value, text });

  /** Shows the suggestion and stores it on the server for internal quality review on the admin page (FR-10, FR-17). */
  function saveDraft(created: AssistantDraft) {
    setPending(null);
    setDraft(created);
    setSavedDraftId(null);
    void storePackage({
      source: "ai",
      customer: created.customer,
      candidateId: created.selectedCandidateId,
      title: created.title,
      summary: created.summary,
      model: created.model,
    }).then((id) => id && setSavedDraftId(id));
  }

  /** Records a package the customer put in the cart; an AI suggestion's own package marks that suggestion (FR-17). */
  function recordCartPackage(customer: ConsultantCustomer, candidate: AssistantCandidate, draftId: string | null) {
    void storePackage({ source: "cart", customer, candidateId: candidate.id, draftId: draftId ?? "" });
  }

  async function writeDraft(result: OkResult) {
    setPhase("writing");
    setModelState((state) => (state === "ready" ? state : "loading"));
    try {
      const created = await draftFromModel(result, findModel(modelId), reportProgress);
      loadedModel.current = modelId;
      setModelState("ready");
      saveDraft(created);
    } catch (reason) {
      setModelState((state) => (state === "loading" ? "error" : state));
      setPending(result);
      setError(reason instanceof Error ? reason.message : "AI-en kunne ikke skrive en forklaring.");
    } finally {
      setPhase("");
    }
  }

  async function makeSuggestion(budgetValue: number) {
    setPhase("searching");
    setError("");
    setDraft(null);
    setOverBudget(null);
    setShowCheapest(false);
    setPending(null);
    setNotice(null);
    let result: ConsultantResponse;
    try {
      const response = await fetch("/api/pakkekonsulent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ vehicleType, subcategory, budget: budgetValue, experience, ageGroup, needs, batteries, targetMinutes }),
      });
      result = await response.json() as ConsultantResponse;
    } catch {
      setPhase("");
      setError("Vi fikk ikke kontakt med serveren. Prøv igjen om litt.");
      return;
    }
    if (result.status === "error") {
      setPhase("");
      setError(result.error);
      return;
    }
    if (result.status === "over-budget") {
      setPhase("");
      setOverBudget(result);
      return;
    }
    setNotice(result.notice);
    if (!support?.ok || !modelUsable) {
      // The packages are known; the customer decides whether to download the model (FR-04, FR-05).
      setPhase("");
      setPending(result);
      return;
    }
    await writeDraft(result);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void makeSuggestion(Number(budget));
  }

  function useMinimumAsBudget() {
    if (!overBudget) return;
    setBudget(String(overBudget.minimumTotal));
    void makeSuggestion(overBudget.minimumTotal);
  }

  async function downloadModel() {
    setError("");
    if (pending) {
      await writeDraft(pending);
      return;
    }
    setModelState("loading");
    try {
      await loadModel(findModel(modelId), reportProgress);
      loadedModel.current = modelId;
      setModelState("ready");
    } catch (reason) {
      setModelState("error");
      setError(reason instanceof Error ? `AI-modellen kunne ikke lastes ned: ${reason.message}` : "AI-modellen kunne ikke lastes ned.");
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 text-[var(--ink)] md:px-6">
      <header className="mb-6 max-w-3xl">
        <h1 className="text-3xl md:text-4xl">Pakkekonsulent</h1>
        <p className="mt-2 text-[17px] text-[var(--ink-2)]">Fortell hva du vil kjøpe og hvor mye du vil bruke. Du får tre komplette pakker der alt passer sammen, og de koster aldri mer enn budsjettet ditt. Du trenger ikke kunne noe om RC fra før.</p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="space-y-4">
          <form onSubmit={submit} className="space-y-4 rounded-xl border border-[var(--line)] bg-white p-5 md:p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Hva vil du kjøpe?
                <select value={vehicleType} onChange={(e) => changeCategory(e.target.value)} required className={fieldClass}>
                  {categories.map((type) => <option key={type} value={type}>{ASSISTANT_CATEGORIES[type]}</option>)}
                </select>
              </label>
              <label className={labelClass}>Type
                <select value={subcategory} onChange={(e) => setSubcategory(e.target.value)} className={fieldClass}>
                  <option value="">Alle typer</option>
                  {subcategories.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            </div>
            <label className={labelClass}>Hvor mye vil du bruke på det meste? (kr)
              <input type="number" min="1" step="1" inputMode="numeric" required value={budget} onChange={(e) => setBudget(e.target.value)} className={`${fieldClass} price`} />
              <span className={hintClass}>Vi foreslår aldri en pakke som koster mer enn dette.</span>
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Erfaring med RC
                <select value={experience} onChange={(e) => setExperience(e.target.value)} className={fieldClass}>
                  <option>Nybegynner</option><option>Litt erfaring</option><option>Erfaren</option>
                </select>
                <span className={hintClass}>{experience === "Nybegynner" ? "Vi viser modeller som er enkle å komme i gang med, og de kommer først." : experience === "Erfaren" ? "Vi viser modeller for deg som har kjørt eller fløyet før. Mange er raskere og mer krevende." : "Vi viser både enkle og kraftigere modeller, uten å velge for deg."}</span>
              </label>
              <label className={labelClass}>Hvem skal bruke den?
                <select value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)} className={fieldClass}>
                  <option>Barn / junior</option><option>Ungdom</option><option>Voksen</option>
                </select>
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>Hvor mange batterier vil du ha? <span className="font-normal text-[var(--ink-3)]">(valgfritt)</span>
                <input type="number" min="1" max="20" step="1" inputMode="numeric" value={batteries} onChange={(e) => setBatteries(e.target.value)} placeholder="1" className={`${fieldClass} price`} />
              </label>
              <label className={labelClass}>Hvor lenge vil du holde på totalt? <span className="font-normal text-[var(--ink-3)]">(minutter, valgfritt)</span>
                <input type="number" min="1" max="300" step="1" inputMode="numeric" value={targetMinutes} onChange={(e) => setTargetMinutes(e.target.value)} placeholder="For eksempel 30" className={`${fieldClass} price`} />
              </label>
            </div>
            <p className={`${hintClass} !-mt-2`}>Batteriet gir bare noen få minutter om gangen, så mange ønsker flere. Vi legger til nok batterier og holder oss innenfor budsjettet. Du kan også skrive det i beskrivelsen, for eksempel «4 batterier» eller «30 min».</p>
            <label className={labelClass}>Fortell hva du ser etter <span className="font-normal text-[var(--ink-3)]">(valgfritt)</span>
              <textarea value={needs} onChange={(e) => setNeeds(e.target.value)} rows={3} placeholder="For eksempel: monstertruck til meg selv som nybegynner, eller en drone til en gave." className={`${fieldClass} resize-y`} />
            </label>
            <button type="submit" disabled={busy || !categories.length} className="btn-build w-full disabled:cursor-wait disabled:opacity-70">
              {busy ? <LoaderCircle size={18} className="animate-spin" aria-hidden /> : <Sparkles size={18} aria-hidden />}
              {phase === "searching" ? "Finner pakker …" : phase === "writing" ? (findModel(modelId).backend === "cpu" ? "Skriver forklaring … (kan ta 1–2 min)" : "Skriver forklaring …") : modelState === "loading" ? "Laster ned AI-modell …" : "Vis de tre beste pakkene"}
            </button>
            {error && <p role="alert" className="note note-warn !mt-0">{error}</p>}
            {!categories.length && <p className="text-sm text-[var(--warn-ink)]">Vi fant ingen modeller vi har gått gjennom. Prøv igjen senere.</p>}
          </form>

          <ModelCard
            support={support}
            modelId={modelId}
            onModelChange={setModelId}
            state={modelState}
            progress={progress}
            busy={busy}
            onDownload={downloadModel}
          />

          <p className="flex gap-2 px-1 text-[13px] text-[var(--ink-3)]">
            <Info size={15} className="mt-0.5 shrink-0" aria-hidden />
            Studentprototype. AI-en skriver bare forklaringen. Hva som passer sammen og prisen kommer fra Elefuns katalog.
          </p>
        </div>

        <section aria-live="polite" className="min-h-72">
          {overBudget ? (
            <OverBudgetNotice
              result={overBudget}
              showCheapest={showCheapest}
              onToggleCheapest={() => setShowCheapest((value) => !value)}
              onUseMinimum={useMinimumAsBudget}
              busy={busy}
            />
          ) : draft ? (
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl">{draft.title}</h2>
                <p className="mt-2 text-[var(--ink-2)]">{draft.summary}</p>
                <p className="mt-2 text-[13px] text-[var(--ink-3)]">Forklaringen er skrevet av AI på maskinen din (prototype) · budsjett <span className="price font-normal">{money(draft.customer.budget)}</span></p>
              </div>
              {notice && <p className="note !m-0">{notice}</p>}
              <PackageList
                candidates={draft.alternatives}
                renderActions={(candidate) => <AddPackageToCart candidate={candidate} onAdded={(added) => recordCartPackage(draft.customer, added, added.id === draft.selectedCandidateId ? savedDraftId : null)} />}
              />
            </div>
          ) : pending ? (
            <PendingPackages result={pending} notice={notice} support={support} modelUsable={modelUsable} onAddToCart={(candidate) => recordCartPackage(pending.customer, candidate, null)} />
          ) : (
            <div className="flex h-full min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--well)] p-8 text-center">
              <Sparkles size={28} className="mb-3 text-[var(--ink-3)]" aria-hidden />
              <h2 className="text-xl">Pakkene dine vises her</h2>
              <p className="mt-2 max-w-sm text-[var(--ink-2)]">Velg hva du vil kjøpe og hvor mye du vil bruke, og trykk «Vis de tre beste pakkene». Du får tre pakker. 1. plass er den rimeligste pakken som passer, og de to neste følger i stigende pris.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function ModelCard({ support, modelId, onModelChange, state, progress, busy, onDownload }: {
  support: BrowserSupport | null;
  modelId: string;
  onModelChange: (id: string) => void;
  state: ModelState;
  progress: { value: number; text: string };
  busy: boolean;
  onDownload: () => void;
}) {
  const model = findModel(modelId);
  const models = availableModels(support);
  const ready = state === "cached" || state === "ready";
  return (
    <section className="rounded-xl border border-[var(--line)] bg-[var(--well)] p-4 text-sm text-[var(--ink-2)]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-sans text-[15px] font-semibold tracking-normal text-[var(--ink)]"><Cpu size={17} className="text-[var(--blue)]" aria-hidden /> Hjelp fra AI (valgfritt)</h2>
        {support?.ok && ready && <span className="status bg-[var(--ok-bg)] text-[var(--ok-ink)]"><Check size={14} className="mr-1" aria-hidden />Klar</span>}
      </div>
      {!support ? (
        <p className="mt-2">Sjekker om nettleseren kan kjøre AI-hjelpen …</p>
      ) : !support.ok ? (
        <p className="mt-2 flex gap-2 text-[var(--warn-ink)]"><TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />{support.reason} Du får fortsatt se og velge pakker, men uten forklaring fra AI.</p>
      ) : (
        <div className="mt-2 space-y-3">
          <div role="note" className="flex gap-2.5 rounded-lg border border-[var(--blue)] bg-[rgb(17_107_160/.08)] p-3 text-[var(--ink)]">
            <FlaskConical size={18} className="mt-0.5 shrink-0 text-[var(--blue)]" aria-hidden />
            <div className="space-y-1">
              <p className="font-semibold">Kun for prototypen, ikke for produksjon</p>
              <p>Her laster du ned AI-en til din egen maskin for å teste den. I en ekte nettbutikk ville du ikke lastet ned noe: forklaringen ville kommet fra Elefuns egen server.</p>
              <p>AI-modell: <a href={modelSourceUrl(model)} target="_blank" rel="noreferrer" className="font-semibold text-[var(--blue)] underline underline-offset-2">{model.gguf ? model.gguf.repo : model.id} på Hugging Face</a>. Teksten din sendes ikke dit, og modellen lagres til neste gang.</p>
            </div>
          </div>
          {model.backend === "cpu"
            ? <p>Standardmodellen bruker vanlig prosessor og fungerer på de fleste bærbare PC-er.</p>
            : <p>Du har valgt en modell som bruker grafikkortet. Standardmodellen fungerer på alle PC-er.</p>}
          <div className="flex flex-wrap items-end gap-2">
            <label className="block font-semibold text-[var(--ink)]">Modell {models.length > 1 && <span className="font-normal text-[var(--ink-3)]">(modeller for grafikkort er valgfrie)</span>}
              <select value={modelId} disabled={busy} onChange={(e) => onModelChange(e.target.value)} className="mt-1 block rounded-lg border border-[var(--line-strong)] bg-white px-3 py-2 text-sm font-normal">
                {models.map((entry) => <option key={entry.id} value={entry.id}>{entry.label} · {entry.download}</option>)}
              </select>
            </label>
            {(state === "not-downloaded" || state === "error") && (
              <button type="button" onClick={onDownload} disabled={busy} className="btn-secondary disabled:opacity-70">
                <Download size={15} aria-hidden /> {state === "error" ? "Prøv igjen" : `Last ned (${model.download})`}
              </button>
            )}
            {state === "unknown" && <span className="pb-2">Sjekker …</span>}
          </div>
          {state === "loading" ? (
            <div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--well-2)]" role="progressbar" aria-label="Nedlasting av AI-modell" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.value * 100)}>
                <div className="h-full bg-[var(--blue)] transition-all" style={{ width: `${Math.round(progress.value * 100)}%` }} />
              </div>
              <p className="mt-1 text-xs text-[var(--ink-3)]"><span className="price font-normal">{Math.round(progress.value * 100)} %</span> · {progress.text}</p>
            </div>
          ) : (
            <p className="text-xs text-[var(--ink-3)]">
              {model.wait}{!ready && ` Krever ${model.requirement}.`}
              {model.backend === "cpu" && !support.multithread && " Nettleseren bruker bare én prosessorkjerne her, så det kan ta lengre tid."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function OverBudgetNotice({ result, showCheapest, onToggleCheapest, onUseMinimum, busy }: {
  result: OverBudget;
  showCheapest: boolean;
  onToggleCheapest: () => void;
  onUseMinimum: () => void;
  busy: boolean;
}) {
  return (
    <div className="space-y-4">
      <div role="alert" className="note note-warn !m-0">
        <TriangleAlert size={20} aria-hidden />
        <div>
          <h2 className="font-sans text-base font-semibold tracking-normal">Ingen pakker innenfor <span className="price">{money(result.customer.budget)}</span></h2>
          <p className="mt-1">Den rimeligste pakken der alt passer sammen i {categoryText(result.customer)}{(result.customer.batteries || result.customer.targetMinutes) && !result.cheapest.batteryPlan?.note ? ", med batteriene du ba om," : ""} koster <strong className="price">{money(result.minimumTotal)}</strong>.</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onUseMinimum} disabled={busy} className="btn-build btn-build-compact disabled:opacity-70">
          Bruk {money(result.minimumTotal)} som budsjett
        </button>
        <button type="button" onClick={onToggleCheapest} aria-expanded={showCheapest} className="btn-secondary">
          {showCheapest ? "Skjul rimeligste pakke" : "Vis rimeligste pakke"} <ChevronDown size={15} className={showCheapest ? "rotate-180" : ""} aria-hidden />
        </button>
      </div>
      {showCheapest && <PackageCard candidate={result.cheapest} defaultOpen />}
    </div>
  );
}

function PendingPackages({ result, notice, support, modelUsable, onAddToCart }: {
  result: OkResult;
  notice: string | null;
  support: BrowserSupport | null;
  modelUsable: boolean;
  onAddToCart: (candidate: AssistantCandidate) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl">{result.candidates.length === 1 ? "Dette er pakken som passer" : `Dine ${result.candidates.length} beste pakker`}</h2>
        <p className="mt-1 text-[var(--ink-2)]">
          Alle koster høyst <span className="price font-normal">{money(result.customer.budget)}</span>. 1. plass er den rimeligste som passer.{" "}
          {support?.ok
            ? modelUsable ? "AI-en klarte ikke å skrive en forklaring, men du kan velge selv." : "Last ned AI-hjelpen hvis du vil ha en forklaring på hvorfor 1. plass passer deg, eller velg selv."
            : ""}
        </p>
      </div>
      {notice && <p className="note !m-0">{notice}</p>}
      <PackageList
        candidates={result.candidates}
        renderActions={(candidate) => <AddPackageToCart candidate={candidate} onAdded={onAddToCart} />}
      />
    </div>
  );
}

function categoryText(customer: ConsultantCustomer) {
  return `${customer.categoryLabel.toLowerCase()}${customer.subcategory ? ` (${customer.subcategory})` : ""}`;
}
