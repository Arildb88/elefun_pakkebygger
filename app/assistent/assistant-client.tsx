"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Bot, CircleAlert, ExternalLink, LoaderCircle, Sparkles } from "lucide-react";
import type { CatalogProduct } from "@/lib/catalog-types";
import { ASSISTANT_CATEGORIES, getVehicleSubcategories } from "@/lib/assistant-categories";
import { rules } from "@/lib/compatibility";
import { ASSISTANT_DRAFTS_KEY, type AssistantDraft } from "@/lib/local-assistant-types";

type ApiResponse = { draft?: AssistantDraft; error?: string };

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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<AssistantDraft | null>(null);

  function changeCategory(value: string) {
    setVehicleType(value);
    setSubcategory("");
  }

  async function makeSuggestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setDraft(null);
    try {
      const response = await fetch("/api/pakkekonsulent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ vehicleType, subcategory, budget: Number(budget), experience, ageGroup, needs }),
      });
      const result = await response.json() as ApiResponse;
      if (!response.ok || !result.draft) throw new Error(result.error || "Kunne ikke lage et forslag.");
      const saved = JSON.parse(localStorage.getItem(ASSISTANT_DRAFTS_KEY) || "[]") as AssistantDraft[];
      localStorage.setItem(ASSISTANT_DRAFTS_KEY, JSON.stringify([result.draft, ...saved]));
      setDraft(result.draft);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Noe gikk galt. Kontroller at Ollama kjører.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 md:px-8">
      <div className="mb-7 rounded-2xl bg-[#116ba0] p-6 text-white md:p-9">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3"><Bot size={30} /><p className="text-sm font-bold uppercase tracking-wide text-white/75">Elefun · lokal språkmodell</p></div>
          <a href="/assistent/godkjenning" className="rounded-lg bg-white/15 px-3 py-2 text-sm font-bold hover:bg-white/25">Se forslag til godkjenning</a>
        </div>
        <h1 className="mt-3 text-3xl font-bold md:text-4xl">Pakkekonsulent</h1>
        <p className="mt-3 max-w-3xl text-white/90">Velg en produktkategori og et budsjett. Språkmodellen velger en passende modell og begrunner pakken blant alternativer som kompatibilitetsreglene har kontrollert.</p>
      </div>

      <div className="mb-6 flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <CircleAlert className="mt-0.5 shrink-0" size={20} />
        <p><strong>Testflyt:</strong> Modellen kan velge og forklare, men avgjør ikke kompatibilitet. Forslaget må leses, eventuelt endres, og godkjennes manuelt. Det publiseres ikke i pakkegeneratoren. Kundeteksten sendes bare til Ollama-instansen som dere selv kjører.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.8fr)]">
        <form onSubmit={makeSuggestion} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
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
              <input type="number" min="0" step="100" required value={budget} onChange={(e) => setBudget(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-3 text-base" />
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
            <textarea value={needs} onChange={(e) => setNeeds(e.target.value)} rows={4} placeholder="For eksempel: gave til en nybegynner, enkel å bruke og helst under 5 000 kr." className="mt-2 block w-full resize-y rounded-lg border border-slate-300 px-3 py-3 text-base font-normal" />
          </label>
          <button type="submit" disabled={loading || !categories.length} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 px-5 py-3 font-bold text-slate-950 hover:bg-amber-300 disabled:cursor-wait disabled:opacity-70">
            {loading ? <LoaderCircle size={18} className="animate-spin" /> : <Sparkles size={18} />}
            {loading ? "Lokal modell lager forslag …" : "Lag AI-forslag"}
          </button>
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {!categories.length && <p className="text-sm text-red-700">Fant ingen kategorier med modeller og gjennomgåtte kompatibilitetsregler.</p>}
        </form>

        <section aria-live="polite" className="min-h-72 rounded-2xl border border-slate-200 bg-slate-50 p-5 md:p-7">
          {!draft ? (
            <div className="flex h-full min-h-56 flex-col items-center justify-center text-center text-slate-600">
              <Bot size={38} className="mb-3 text-[#116ba0]" />
              <h2 className="text-xl font-bold text-slate-900">Ingen forslag ennå</h2>
              <p className="mt-2 max-w-sm">Velg hovedkategori og budsjett. Språkmodellen velger en konkret modell og pakke, som du deretter kan gjennomgå manuelt.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm font-bold uppercase tracking-wide text-[#116ba0]">Utkast fra {draft.model}</p>
              <h2 className="text-2xl font-bold text-slate-950">{draft.title}</h2>
              <p className="text-slate-700">{draft.summary}</p>
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                <p><strong>Kategori:</strong> {draft.customer.categoryLabel}{draft.customer.subcategory ? ` · ${draft.customer.subcategory}` : ""}</p>
                <p><strong>Valgt modell:</strong> {draft.customer.vehicleName}</p>
                <p><strong>Budsjett:</strong> {new Intl.NumberFormat("nb-NO").format(draft.customer.budget)} kr</p>
                <p><strong>Pakkealternativer:</strong> {draft.alternatives.length}</p>
              </div>
              <a href="/assistent/godkjenning" className="inline-flex items-center gap-2 rounded-lg bg-[#116ba0] px-4 py-3 font-bold text-white hover:bg-[#0c5682]">Åpne godkjenning <ExternalLink size={16} /></a>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
