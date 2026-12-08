"use client";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Bot, Check, CircleAlert, RotateCcw, ShieldCheck, Sparkles, X } from "lucide-react";
import type { CatalogProduct } from "@/lib/catalog-types";
import { controllerIdsFor, evaluatePackage, packageLines, rules, type PackageEvaluation } from "@/lib/compatibility";

type Candidate = {
  vehicle: CatalogProduct;
  lines: ReturnType<typeof packageLines>;
  total: number;
  evaluation: PackageEvaluation;
};

const formatPrice = (price: number) => new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 }).format(price) + " kr";

function suggestions(products: CatalogProduct[], vehicleId: string): Candidate[] {
  const vehicle = products.find((p) => p.id === vehicleId && p.kind === "vehicle");
  if (!vehicle) return [];
  const rule = rules[vehicle.id];
  if (!rule) return [];

  const batteries = rule.includedBattery
    ? [undefined]
    : rule.batteryIds.map((id) => products.find((p) => p.id === id && p.kind === "battery")).filter((p): p is CatalogProduct => !!p);
  const chargers = rule.includedCharger
    ? [undefined]
    : rule.chargerIds.map((id) => products.find((p) => p.id === id && p.kind === "charger")).filter((p): p is CatalogProduct => !!p);
  const radios = rule.controller?.included || rule.controller?.defaultNone
    ? [[]]
    : rule.controller?.sets?.length
      ? rule.controller.sets.map((_, index) => controllerIdsFor(rule, String(index)))
      : rule.controller?.noneLabel ? [[]] : [];
  const goggles = rule.gogglesIds?.map((id) => products.find((p) => p.id === id && p.kind === "goggles")).filter((p): p is CatalogProduct => !!p) ?? [];

  if (!batteries.length || !chargers.length || !radios.length || (rule.gogglesIds?.length && !goggles.length)) return [];

  const results: Candidate[] = [];
  for (const battery of batteries) {
    for (const charger of chargers) {
      for (const controllerIds of radios) {
        const gogglesChoices = rule.gogglesIds?.length ? goggles : [undefined];
        for (const goggle of gogglesChoices) {
          const evaluation = evaluatePackage(vehicle, battery, charger, controllerIds, products, goggle);
          if (!["CONFIRMED", "RULE_DERIVED"].includes(evaluation.status)) continue;
          const lines = packageLines(products, vehicle, battery, charger, { controllerIds, goggles: goggle });
          const total = lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
          results.push({ vehicle, lines, total, evaluation });
        }
      }
    }
  }

  return results.sort((a, b) => a.total - b.total);
}

export default function AssistantClient({ products }: { products: CatalogProduct[] }) {
  const vehicles = useMemo(
    () => products.filter((p) => p.kind === "vehicle" && !!rules[p.id]).sort((a, b) => a.name.localeCompare(b.name, "nb")),
    [products],
  );
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? "");
  const [budget, setBudget] = useState("5000");
  const [experience, setExperience] = useState("Nybegynner");
  const [ageGroup, setAgeGroup] = useState("Voksen");
  const [needs, setNeeds] = useState("");
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [status, setStatus] = useState<"waiting" | "approved" | "rejected">("waiting");
  const [budgetNotice, setBudgetNotice] = useState("");

  function makeSuggestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const promptBudget = needs.match(/(?:budsjett|maks|under|rundt)?\s*(\d[\d .]{2,})\s*(?:kr|kroner)/i)?.[1];
    const normalizedBudget = promptBudget ? Number(promptBudget.replace(/[ .]/g, "")) : Number(budget);
    const choices = suggestions(products, vehicleId);
    const withinBudget = choices.find((choice) => choice.total <= normalizedBudget);
    const selected = withinBudget ?? choices[0] ?? null;
    setCandidate(selected);
    setStatus("waiting");
    setBudgetNotice(selected && !withinBudget ? "Ingen gjennomgått pakke kom innenfor budsjettet. Vi viser den rimeligste pakken i katalogen, så du kan vurdere om budsjettet bør justeres." : "");
  }

  const selectedVehicle = vehicles.find((p) => p.id === vehicleId);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-8">
      <div className="mb-7 rounded-2xl bg-[#116ba0] p-6 text-white md:p-9">
        <div className="flex items-center gap-3"><Bot size={30} /><p className="text-sm font-bold uppercase tracking-wide text-white/75">Elefun · testfunksjon</p></div>
        <h1 className="mt-2 text-3xl font-bold md:text-4xl">Pakkekonsulent</h1>
        <p className="mt-3 max-w-3xl text-white/90">Beskriv budsjett og behov. Testversjonen finner en pakke fra katalogen og viser hvilke kompatibilitetsregler forslaget bygger på.</p>
      </div>

      <div className="mb-6 flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <CircleAlert className="mt-0.5 shrink-0" size={20} />
        <p><strong>Dette er en regelbasert test, ikke en språkmodell ennå.</strong> Den bruker produktkatalogen og kompatibilitetsreglene i prosjektet. Den sender ikke data til en ekstern AI-tjeneste. Forslag må vurderes av en fagperson før publisering.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.85fr)]">
        <form onSubmit={makeSuggestion} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
          <h2 className="text-xl font-bold text-slate-900">Hva skal pakken passe til?</h2>
          <label className="block text-sm font-semibold text-slate-800">Modell
            <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} required className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base">
              {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.name}</option>)}
            </select>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-slate-800">Maksbudsjett (kr)
              <input type="number" min="0" step="100" value={budget} onChange={(e) => setBudget(e.target.value)} className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-3 text-base" />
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
            <span className="mt-1 block font-normal text-slate-500">Alder brukes bare som kontekst for forklaring i denne testen, ikke til å velge eller filtrere produkter.</span>
          </label>

          <label className="block text-sm font-semibold text-slate-800">Fortell kort hva du ser etter
            <textarea value={needs} onChange={(e) => setNeeds(e.target.value)} rows={3} placeholder="For eksempel: gave til nybegynner, helst under 5 000 kr" className="mt-2 block w-full resize-y rounded-lg border border-slate-300 px-3 py-3 text-base font-normal" />
          </label>
          <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 px-5 py-3 font-bold text-slate-950 hover:bg-amber-300">
            <Sparkles size={18} /> Finn et forslag
          </button>
        </form>

        <section aria-live="polite" className="min-h-80 rounded-2xl border border-slate-200 bg-slate-50 p-5 md:p-7">
          {!candidate ? (
            <div className="flex h-full min-h-64 flex-col items-center justify-center text-center text-slate-600">
              <Bot size={38} className="mb-3 text-[#116ba0]" />
              <h2 className="text-xl font-bold text-slate-900">Pakkeforslaget vises her</h2>
              <p className="mt-2 max-w-sm">Velg modell, budsjett og erfaringsnivå for å se et forslag som følger de gjennomgåtte kompatibilitetsreglene.</p>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-sm font-bold uppercase tracking-wide text-[#116ba0]">Forslag til {ageGroup.toLowerCase()} · {experience.toLowerCase()}</p><h2 className="mt-1 text-xl font-bold text-slate-950">Pakke til {candidate.vehicle.name}</h2></div>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">Kompatibilitet gjennomgått</span>
              </div>

              {budgetNotice && <p className="mt-4 rounded-lg bg-amber-100 p-3 text-sm text-amber-950">{budgetNotice}</p>}
              {needs.trim() && <p className="mt-4 text-sm text-slate-700"><strong>Behov:</strong> {needs}</p>}

              <ul className="mt-5 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                {candidate.lines.map(({ product, quantity }) => (
                  <li key={product.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                    <span className="text-slate-800">{product.name}{quantity > 1 ? <span className="text-slate-500"> × {quantity}</span> : null}</span>
                    <span className="shrink-0 font-semibold text-slate-900">{formatPrice(product.price * quantity)}</span>
                  </li>
                ))}
                <li className="flex justify-between gap-3 p-3 font-bold"><span>Sum</span><span>{formatPrice(candidate.total)}</span></li>
              </ul>

              <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
                <p className="flex items-center gap-2 font-bold"><ShieldCheck size={18} /> Hvorfor dette forslaget?</p>
                <p className="mt-1">{candidate.evaluation.status === "CONFIRMED" ? "Kombinasjonen er bekreftet av en kilde i produktreglene." : "Kombinasjonen følger en gjennomgått regel i prosjektets kompatibilitetsdata."}</p>
                {candidate.evaluation.evidence.length > 0 && <p className="mt-2 text-xs">Kontrollerte deler: {candidate.evaluation.evidence.map((item) => item.part).join(", ")}.</p>}
              </div>

              <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-bold text-slate-900">Menneskelig godkjenning</p>
                <p className="mt-1 text-sm text-slate-600">{status === "approved" ? "Markert som godkjent i denne nettleserøkten. Forslaget er ikke publisert." : status === "rejected" ? "Forslaget er avvist i denne nettleserøkten. Det er ikke publisert." : "Forslaget er et utkast og må vurderes av en fagperson før det eventuelt kan publiseres."}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setStatus("approved")} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-800"><Check size={16} /> Godkjenn i test</button>
                  <button type="button" onClick={() => setStatus("rejected")} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"><X size={16} /> Avvis</button>
                  <button type="button" onClick={() => { setCandidate(null); setStatus("waiting"); setBudgetNotice(""); }} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"><RotateCcw size={16} /> Nytt forslag</button>
                </div>
              </div>
              <p className="mt-4 text-xs text-slate-500">Prisene er katalogens øyeblikksbilder. Totalen tar med modellens registrerte batteriantall, kabler og valgte deler.</p>
            </>
          )}
        </section>
      </div>
      {!vehicles.length && selectedVehicle === undefined ? <p className="mt-6 text-red-700">Fant ingen modeller med gjennomgåtte kompatibilitetsdata i katalogen.</p> : null}
    </main>
  );
}
