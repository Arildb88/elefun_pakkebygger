"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Bot, Check, ChevronDown, CircleAlert, Cpu, Download, ExternalLink, LoaderCircle, Send, Sparkles, TriangleAlert } from "lucide-react";
import { AddPackageToCart } from "@/components/assistant-package-actions";
import type { CatalogProduct } from "@/lib/catalog-types";
import { ASSISTANT_CATEGORIES, getVehicleSubcategories } from "@/lib/assistant-categories";
import { rules, STATUS_LABELS } from "@/lib/compatibility";
import { ASSISTANT_DRAFTS_KEY, type AssistantCandidate, type AssistantDraft, type ConsultantCustomer, type ConsultantResponse } from "@/lib/local-assistant-types";
import {
  BROWSER_MODELS,
  DEFAULT_BROWSER_MODEL,
  checkBrowserSupport,
  generateAnswer,
  isModelCached,
  loadModel,
  type BrowserModelId,
  type BrowserSupport,
} from "@/lib/browser-llm";

type OkResult = Extract<ConsultantResponse, { status: "ok" }>;
type OverBudget = Extract<ConsultantResponse, { status: "over-budget" }>;
type ModelState = "unknown" | "not-downloaded" | "cached" | "loading" | "ready" | "error";

const money = (value: number) => `${new Intl.NumberFormat("nb-NO").format(value)} kr`;
const MAX_ATTEMPTS = 2;
const NO_MODEL_LABEL = "Uten språkmodell";
const selectedCandidate = (draft: AssistantDraft) => draft.alternatives.find((candidate) => candidate.id === draft.selectedCandidateId);

/** Asks the browser model to pick among the server's packages; anything outside that list is rejected (FR-06). */
async function draftFromModel(result: OkResult, modelId: BrowserModelId, onProgress: (progress: number, text: string) => void): Promise<AssistantDraft> {
  const engine = await loadModel(modelId, onProgress);
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let answer;
    try {
      answer = await generateAnswer(engine, result.prompt);
    } catch {
      continue;
    }
    const selected = result.candidates.find((candidate) => candidate.id === String(answer.candidateId ?? ""));
    if (!selected || selected.total > result.customer.budget) continue;
    if (typeof answer.title !== "string" || typeof answer.summary !== "string" || !answer.title.trim() || !answer.summary.trim()) continue;
    return {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      model: modelId,
      title: answer.title.slice(0, 120),
      summary: answer.summary.slice(0, 1000),
      customer: { ...result.customer, vehicleName: selected.vehicleName },
      selectedCandidateId: selected.id,
      alternatives: result.candidates,
      status: "waiting",
    };
  }
  throw new Error("Språkmodellen ga ikke et gyldig forslag. Prøv på nytt, eller velg den større modellen.");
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

  const [support, setSupport] = useState<BrowserSupport | null>(null);
  const [modelId, setModelId] = useState<BrowserModelId>(DEFAULT_BROWSER_MODEL);
  const [modelState, setModelState] = useState<ModelState>("unknown");
  const [progress, setProgress] = useState({ value: 0, text: "" });

  const [phase, setPhase] = useState<"" | "searching" | "writing">("");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<AssistantDraft | null>(null);
  const [overBudget, setOverBudget] = useState<OverBudget | null>(null);
  const [showCheapest, setShowCheapest] = useState(false);
  // Packages found while the model was not available yet; used when the customer downloads it.
  const [pending, setPending] = useState<OkResult | null>(null);
  const loadedModel = useRef<BrowserModelId | null>(null);

  const modelUsable = modelState === "cached" || modelState === "ready";
  const busy = phase !== "" || modelState === "loading";

  useEffect(() => {
    let active = true;
    checkBrowserSupport().then((result) => active && setSupport(result));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!support?.ok) return;
    let active = true;
    if (loadedModel.current === modelId) {
      setModelState("ready");
    } else {
      setModelState("unknown");
      isModelCached(modelId).then((cached) => active && setModelState(cached ? "cached" : "not-downloaded"));
    }
    return () => { active = false; };
  }, [modelId, support]);

  function changeCategory(value: string) {
    setVehicleType(value);
    setSubcategory("");
  }

  const reportProgress = (value: number, text: string) => setProgress({ value, text });

  function saveDraft(created: AssistantDraft) {
    try {
      const saved = JSON.parse(localStorage.getItem(ASSISTANT_DRAFTS_KEY) || "[]") as AssistantDraft[];
      localStorage.setItem(ASSISTANT_DRAFTS_KEY, JSON.stringify([created, ...saved]));
    } catch {
      setError("Utkastet kunne ikke lagres i nettleseren.");
      return;
    }
    setPending(null);
    setDraft(created);
  }

  /** A draft for review without language-model text (FR-10); the alternatives are the same within-budget packages. */
  function sendWithoutModel(result: OkResult, candidate: AssistantCandidate) {
    setError("");
    saveDraft({
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      model: NO_MODEL_LABEL,
      title: candidate.vehicleName.replace(/\s+/g, " ").trim().slice(0, 120),
      summary: `Utkast laget uten språkmodell. Pakken er valgt blant kompatibilitetskontrollerte pakker innenfor budsjettet på ${money(result.customer.budget)}. Skriv en begrunnelse før godkjenning.`,
      customer: { ...result.customer, vehicleName: candidate.vehicleName },
      selectedCandidateId: candidate.id,
      alternatives: result.candidates,
      status: "waiting",
    });
  }

  async function writeDraft(result: OkResult) {
    setPhase("writing");
    setModelState((state) => (state === "ready" ? state : "loading"));
    try {
      const created = await draftFromModel(result, modelId, reportProgress);
      loadedModel.current = modelId;
      setModelState("ready");
      saveDraft(created);
    } catch (reason) {
      setModelState((state) => (state === "loading" ? "error" : state));
      setPending(result);
      setError(reason instanceof Error ? reason.message : "Språkmodellen kunne ikke lage et forslag.");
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
    let result: ConsultantResponse;
    try {
      const response = await fetch("/api/pakkekonsulent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ vehicleType, subcategory, budget: budgetValue, experience, ageGroup, needs }),
      });
      result = await response.json() as ConsultantResponse;
    } catch {
      setPhase("");
      setError("Fikk ikke kontakt med serveren. Prøv igjen.");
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
      await loadModel(modelId, reportProgress);
      loadedModel.current = modelId;
      setModelState("ready");
    } catch (reason) {
      setModelState("error");
      setError(reason instanceof Error ? `Modellen kunne ikke lastes: ${reason.message}` : "Modellen kunne ikke lastes.");
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 md:px-8">
      <div className="mb-7 rounded-2xl bg-[#116ba0] p-6 text-white md:p-9">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3"><Bot size={30} /><p className="text-sm font-bold uppercase tracking-wide text-white/75">Elefun · språkmodell på din maskin</p></div>
          <a href="/assistent/godkjenning" className="rounded-lg bg-white/15 px-3 py-2 text-sm font-bold hover:bg-white/25">Se forslag til godkjenning</a>
        </div>
        <h1 className="mt-3 text-3xl font-bold md:text-4xl">Pakkekonsulent</h1>
        <p className="mt-3 max-w-3xl text-white/90">Velg en produktkategori og et budsjett. Språkmodellen kjører i nettleseren din, velger en passende modell og begrunner pakken blant alternativer som kompatibilitetsreglene har kontrollert.</p>
      </div>

      <div className="mb-6 flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <CircleAlert className="mt-0.5 shrink-0" size={20} />
        <p><strong>Testflyt:</strong> Modellen kan velge og forklare, men avgjør ikke kompatibilitet eller pris. Forslaget må leses, eventuelt endres, og godkjennes manuelt. Det publiseres ikke i pakkegeneratoren. Språkmodellen kjører på din egen maskin.</p>
      </div>

      <ModelCard
        support={support}
        modelId={modelId}
        onModelChange={setModelId}
        state={modelState}
        progress={progress}
        busy={busy}
        onDownload={downloadModel}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.8fr)]">
        <form onSubmit={submit} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
          <h2 className="text-xl font-bold text-slate-900">Kundens ønsker</h2>
          <label className="block text-sm font-semibold text-slate-800">Hovedkategori
            <select value={vehicleType} onChange={(e) => changeCategory(e.target.value)} required className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base">
              {categories.map((type) => <option key={type} value={type}>{ASSISTANT_CATEGORIES[type]}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold text-slate-800">Underkategori
            <select value={subcategory} onChange={(e) => setSubcategory(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base">
              <option value="">Alle underkategorier</option>
              {subcategories.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <span className="mt-1 block font-normal text-slate-500">Viser underkategorier som finnes i dagens modellutvalg.</span>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-slate-800">Maksbudsjett (kr)
              <input type="number" min="1" step="1" inputMode="numeric" required value={budget} onChange={(e) => setBudget(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-3 text-base" />
              <span className="mt-1 block font-normal text-slate-500">Absolutt øvre grense. Vi foreslår aldri en pakke som koster mer.</span>
            </label>
            <label className="block text-sm font-semibold text-slate-800">Erfaringsnivå
              <select value={experience} onChange={(e) => setExperience(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base">
                <option>Nybegynner</option><option>Litt erfaring</option><option>Erfaren</option>
              </select>
            </label>
          </div>
          <label className="block text-sm font-semibold text-slate-800">Hvem er produktet til?
            <select value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base">
              <option>Barn / junior</option><option>Ungdom</option><option>Voksen</option>
            </select>
          </label>
          <label className="block text-sm font-semibold text-slate-800">Beskriv behovet
            <textarea value={needs} onChange={(e) => setNeeds(e.target.value)} rows={4} placeholder="For eksempel: gave til en nybegynner, enkel å bruke." className="mt-2 block w-full resize-y rounded-lg border border-slate-300 px-3 py-3 text-base font-normal" />
          </label>
          <button type="submit" disabled={busy || !categories.length} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 px-5 py-3 font-bold text-slate-950 hover:bg-amber-300 disabled:cursor-wait disabled:opacity-70">
            {busy ? <LoaderCircle size={18} className="animate-spin" /> : <Sparkles size={18} />}
            {phase === "searching" ? "Finner pakker innenfor budsjettet …" : phase === "writing" ? "Språkmodellen skriver forslag …" : modelState === "loading" ? "Laster språkmodell …" : "Lag AI-forslag"}
          </button>
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {!categories.length && <p className="text-sm text-red-700">Fant ingen kategorier med modeller og gjennomgåtte kompatibilitetsregler.</p>}
        </form>

        <section aria-live="polite" className="min-h-72 rounded-2xl border border-slate-200 bg-slate-50 p-5 md:p-7">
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
              <p className="text-sm font-bold uppercase tracking-wide text-[#116ba0]">Utkast fra {draft.model}</p>
              <h2 className="text-2xl font-bold text-slate-950">{draft.title}</h2>
              <p className="text-slate-700">{draft.summary}</p>
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                <p><strong>Kategori:</strong> {draft.customer.categoryLabel}{draft.customer.subcategory ? ` · ${draft.customer.subcategory}` : ""}</p>
                <p><strong>Budsjett:</strong> {money(draft.customer.budget)} · {draft.alternatives.length} {draft.alternatives.length === 1 ? "pakke passer" : "pakker passer"}</p>
              </div>
              {selectedCandidate(draft) && <PackageDetails candidate={selectedCandidate(draft)!} actions={<AddPackageToCart candidate={selectedCandidate(draft)!} />} />}
              <p className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900"><Check size={16} className="shrink-0" /> Utkastet er lagret og venter på godkjenning. Der kan du også velge et annet pakkealternativ.</p>
              <a href="/assistent/godkjenning" className="inline-flex items-center gap-2 rounded-lg bg-[#116ba0] px-4 py-3 font-bold text-white hover:bg-[#0c5682]">Åpne godkjenning <ExternalLink size={16} /></a>
            </div>
          ) : pending ? (
            <PendingPackages result={pending} support={support} modelUsable={modelUsable} onSendToReview={(candidate) => sendWithoutModel(pending, candidate)} />
          ) : (
            <div className="flex h-full min-h-56 flex-col items-center justify-center text-center text-slate-600">
              <Bot size={38} className="mb-3 text-[#116ba0]" />
              <h2 className="text-xl font-bold text-slate-900">Ingen forslag ennå</h2>
              <p className="mt-2 max-w-sm">Velg hovedkategori og budsjett. Språkmodellen velger en konkret modell og pakke, som du deretter kan gjennomgå manuelt.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function ModelCard({ support, modelId, onModelChange, state, progress, busy, onDownload }: {
  support: BrowserSupport | null;
  modelId: BrowserModelId;
  onModelChange: (id: BrowserModelId) => void;
  state: ModelState;
  progress: { value: number; text: string };
  busy: boolean;
  onDownload: () => void;
}) {
  const model = BROWSER_MODELS.find((entry) => entry.id === modelId) ?? BROWSER_MODELS[0];
  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
      <div className="flex items-center gap-2"><Cpu size={20} className="text-[#116ba0]" /><h2 className="text-lg font-bold text-slate-900">AI-modell på din maskin</h2></div>
      {!support ? (
        <p className="mt-2 text-sm text-slate-600">Sjekker om nettleseren kan kjøre språkmodellen …</p>
      ) : !support.ok ? (
        <p role="alert" className="mt-3 flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800"><TriangleAlert size={18} className="mt-0.5 shrink-0" />{support.reason} Du kan fortsatt se hvilke pakker som passer budsjettet.</p>
      ) : (
        <div className="mt-3 space-y-3 text-sm text-slate-700">
          <p>Språkmodellen lastes ned fra Hugging Face til nettleseren din og kjører på grafikkortet ditt. Elefuns server kjører ingen modell, og teksten du skriver sendes ikke til Hugging Face. Etter første nedlasting lagres modellen i nettleseren.</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block font-semibold text-slate-800">Modell
              <select value={modelId} disabled={busy} onChange={(e) => onModelChange(e.target.value as BrowserModelId)} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-base">
                {BROWSER_MODELS.map((entry) => <option key={entry.id} value={entry.id}>{entry.label} · {entry.download}</option>)}
              </select>
            </label>
            {state === "not-downloaded" || state === "error" ? (
              <button type="button" onClick={onDownload} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-[#116ba0] px-4 py-2.5 font-bold text-white hover:bg-[#0c5682] disabled:opacity-70">
                <Download size={16} /> {state === "error" ? "Prøv igjen" : `Last ned modell (${model.download})`}
              </button>
            ) : (
              <p className="pb-2 font-semibold text-slate-800">
                {state === "unknown" ? "Sjekker nedlasting …" : state === "cached" ? "Lastet ned – klar til bruk" : state === "ready" ? "Klar" : "Laster …"}
              </p>
            )}
          </div>
          <p className="text-slate-500">Krever {model.memory}. Nedlastingen kan ta noen minutter.</p>
          {state === "loading" && (
            <div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress.value * 100)}>
                <div className="h-full bg-[#116ba0] transition-all" style={{ width: `${Math.round(progress.value * 100)}%` }} />
              </div>
              <p className="mt-1 text-xs text-slate-500">{Math.round(progress.value * 100)} % · {progress.text}</p>
            </div>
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
      <div role="alert" className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
        <TriangleAlert size={22} className="mt-0.5 shrink-0" />
        <div>
          <h2 className="text-lg font-bold">Ingen pakker innenfor {money(result.customer.budget)}</h2>
          <p className="mt-1 text-sm">Vi fant ingen kompatibel pakke i {categoryText(result.customer)} som holder seg innenfor budsjettet. Rimeligste kompatible pakke koster <strong>{money(result.minimumTotal)}</strong>.</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onToggleCheapest} aria-expanded={showCheapest} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-bold text-slate-900 hover:bg-slate-100">
          {showCheapest ? "Skjul rimeligste pakke" : "Vis rimeligste pakke"} <ChevronDown size={16} className={showCheapest ? "rotate-180" : ""} />
        </button>
        <button type="button" onClick={onUseMinimum} disabled={busy} className="rounded-lg bg-[#116ba0] px-4 py-2.5 font-bold text-white hover:bg-[#0c5682] disabled:opacity-70">
          Bruk {money(result.minimumTotal)} som budsjett
        </button>
      </div>
      {showCheapest && <PackageDetails candidate={result.cheapest} />}
    </div>
  );
}

function PendingPackages({ result, support, modelUsable, onSendToReview }: {
  result: OkResult;
  support: BrowserSupport | null;
  modelUsable: boolean;
  onSendToReview: (candidate: AssistantCandidate) => void;
}) {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-slate-900">{result.candidates.length} {result.candidates.length === 1 ? "pakke passer" : "pakker passer"} budsjettet</h2>
      <p className="text-sm text-slate-700">
        {support?.ok
          ? modelUsable ? "Språkmodellen kunne ikke lage et forslag. Prøv igjen, eller velg en pakke under uten AI-tekst." : "Last ned AI-modellen over for å få et begrunnet forslag, eller velg en pakke under uten AI-tekst."
          : "Nettleseren kan ikke kjøre språkmodellen, men du kan velge blant pakkene som passer budsjettet."}
      </p>
      <div className="space-y-2">
        {result.candidates.map((candidate, index) => (
          <details key={candidate.id} open={index === 0} className="rounded-xl border border-slate-200 bg-white">
            <summary className="flex cursor-pointer items-center justify-between gap-3 p-3 text-sm font-semibold"><span>{candidate.vehicleName}</span><span className="shrink-0">{money(candidate.total)}</span></summary>
            <div className="border-t border-slate-200 p-3">
              <PackageDetails
                candidate={candidate}
                bare
                actions={<>
                  <AddPackageToCart candidate={candidate} />
                  <button type="button" onClick={() => onSendToReview(candidate)} className="inline-flex items-center gap-2 rounded-lg border border-[#116ba0] px-4 py-2.5 font-bold text-[#116ba0] hover:bg-sky-50">
                    <Send size={16} aria-hidden /> Send til godkjenning
                  </button>
                </>}
              />
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}

function PackageDetails({ candidate, bare = false, actions }: { candidate: AssistantCandidate; bare?: boolean; actions?: ReactNode }) {
  const status = STATUS_LABELS[candidate.compatibility];
  return (
    <div className={bare ? "text-sm" : "rounded-xl border border-slate-200 bg-white p-4 text-sm"}>
      {!bare && <h3 className="font-bold text-slate-900">{candidate.vehicleName}</h3>}
      <p className="mt-1 text-emerald-800"><strong>{status.label}:</strong> {status.help}</p>
      <ul className="mt-3 divide-y divide-slate-100">
        {candidate.lines.map((line) => (
          <li key={`${line.productId}-${line.kind}`} className="flex justify-between gap-3 py-1.5">
            <a href={`/produkt/${line.productId}`} className="hover:underline">{line.quantity > 1 ? `${line.quantity} × ` : ""}{line.name}</a>
            <span className="shrink-0">{money(line.price * line.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex justify-between border-t border-slate-200 pt-2 font-bold"><span>Totalt</span><span>{money(candidate.total)}</span></p>
      <p className="mt-1 text-xs text-slate-500">Priser er et øyeblikksbilde fra katalogen og kan ha endret seg.</p>
      {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

function categoryText(customer: ConsultantCustomer) {
  return `${customer.categoryLabel.toLowerCase()}${customer.subcategory ? ` (${customer.subcategory})` : ""}`;
}
