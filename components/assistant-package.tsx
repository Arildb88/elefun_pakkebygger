"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { BatteryFull, Check, ChevronDown, Minus, Plus, ShoppingCart, Star, TriangleAlert } from "lucide-react";
import { readCart, writeCart } from "@/lib/cart";
import { cleanName } from "@/lib/store";
import { countLabel, ratingLabel } from "@/lib/reviews";
import type { AssistantCandidate } from "@/lib/local-assistant-types";
import { BATTERY_EXPLAINER, batteryLine, compareWithFirst, optionPoints, optionTitle, type Point } from "@/lib/package-compare";

export const money = (value: number) => `${new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 }).format(value)} kr`;

/** Customer wording for the compatibility status (FR-06 in 006). The status itself still comes from lib/compatibility.ts. */
const STATUS_TEXT = {
  CONFIRMED: { label: "Passer sammen", help: "Elefun eller produsenten oppgir at alle delene passer til modellen." },
  RULE_DERIVED: { label: "Passer sammen (vår vurdering)", help: "Vi har gått gjennom delene og de passer sammen. Elefun oppgir ikke alle koblingene direkte." },
  CONDITIONAL: { label: "Passer, men sjekk først", help: "Pakken kan brukes, men det er noe du må sjekke selv før du kjøper." },
} as const;

/** Badge text for first, second and third place (FR-04 in 006). The place is written out, never only a colour. */
const PLACE_TEXT: Record<number, string> = { 1: "1. plass – best for deg", 2: "2. plass", 3: "3. plass" };

/** Puts a compatibility-checked package in the demo cart at catalog prices, without package discount (FR-09). Green is money (DESIGN.md). */
export function AddPackageToCart({ candidate, onAdded }: { candidate: AssistantCandidate; onAdded?: (candidate: AssistantCandidate) => void }) {
  const [added, setAdded] = useState(false);

  function add() {
    writeCart([
      ...readCart(),
      {
        id: crypto.randomUUID(),
        name: cleanName(candidate.vehicleName),
        total: candidate.total,
        lines: candidate.lines.map((line) => ({ id: line.productId, name: cleanName(line.name), quantity: line.quantity, price: line.price })),
      },
    ]);
    setAdded(true);
    onAdded?.(candidate);
    window.setTimeout(() => setAdded(false), 2200);
  }

  return (
    <button type="button" onClick={add} className="btn-buy btn-buy-compact">
      {added ? <Check size={16} aria-hidden /> : <ShoppingCart size={16} aria-hidden />}
      {added ? "Lagt i handlevognen" : "Legg i handlevogn"}
      <span className="sr-only" aria-live="polite">{added ? "Pakken er lagt i demo-handlevognen" : ""}</span>
    </button>
  );
}

/** What the package has against the customer's battery or time request (FR-26). Times are estimates and say so. */
function BatteryLine({ plan }: { plan: NonNullable<AssistantCandidate["batteryPlan"]> }) {
  const packs = plan.perUnit > 1 ? ` (${plan.units} × pakke med ${plan.perUnit})` : "";
  const time = plan.totalMinutes !== null ? ` · ca. ${Math.round(plan.totalMinutes)} min ${plan.timeWord} totalt` : "";
  return (
    <div className="mt-3 text-sm text-[var(--ink-2)]">
      {plan.batteries > 0 && (
        <p className="flex items-center gap-1.5">
          <BatteryFull size={16} className="shrink-0 text-[var(--blue)]" aria-hidden />
          <span><strong className="price font-semibold text-[var(--ink)]">{plan.batteries} batterier</strong>{packs}{time}</span>
        </p>
      )}
      {plan.totalMinutes !== null && plan.batteries > 0 && <p className="mt-0.5 pl-[22px] text-xs text-[var(--ink-3)]">Dette er et anslag{plan.basis === "stated" ? " basert på tiden Elefun oppgir" : " basert på vekt og batteri"}. Tiden du får varierer med hvordan du kjører eller flyr, vind og kulde.</p>}
      {plan.note && <p className="mt-1 text-xs text-[var(--ink-3)]">{plan.note}</p>}
    </div>
  );
}

/** Gets and gives up, as a list. Sign and words both say which it is, never only colour (FR-03 in 007). */
function PointList({ points }: { points: Point[] }) {
  if (!points.length) return null;
  return (
    <ul className="space-y-0.5">
      {points.map((point) => (
        <li key={point.text} className="flex items-start gap-1.5">
          {point.tone === "plus" ? <Plus size={14} className="mt-1 shrink-0 text-[var(--ok-ink)]" aria-label="Fordel" /> : point.tone === "minus" ? <Minus size={14} className="mt-1 shrink-0 text-[var(--warn-ink)]" aria-label="Avkall" /> : <span className="w-3.5 shrink-0" aria-hidden />}
          <span>{point.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** One package: name, price and status up front; the parts are folded away until asked for. */
export function PackageCard({ candidate, actions, highlight = false, defaultOpen = false, place, first }: {
  candidate: AssistantCandidate;
  /** 1st place, so the card can say how it differs from it. */
  first?: AssistantCandidate;
  /** 1, 2 or 3 when the card is part of the ranked list. */
  place?: number;
  actions?: ReactNode;
  highlight?: boolean;
  defaultOpen?: boolean;
}) {
  const status = STATUS_TEXT[candidate.compatibility];
  const conditional = candidate.compatibility === "CONDITIONAL";
  const cautions = candidate.cautions ?? [];
  const parts = candidate.lines.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <article className={`rounded-xl border bg-white p-4 ${highlight ? "border-[var(--blue)]" : "border-[var(--line)]"}`}>
      {place && PLACE_TEXT[place] && (
        <p className={`mb-2 inline-block rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${place === 1 ? "bg-[var(--blue)] text-white" : "bg-[var(--well-2)] text-[var(--ink)]"}`}>{PLACE_TEXT[place]}</p>
      )}
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base leading-snug text-[var(--ink)]">{cleanName(candidate.vehicleName)}</h3>
        <span className="price shrink-0 text-lg text-[var(--ink)]">{money(candidate.total)}</span>
      </div>
      <p className="mt-2">
        {conditional
          ? <span className="status bg-[var(--warn-bg)] text-[var(--warn-ink)]" title={status.help}><TriangleAlert size={14} className="mr-1" aria-hidden />{status.label}</span>
          : <span className="status bg-[var(--ok-bg)] text-[var(--ok-ink)]" title={status.help}><Check size={14} className="mr-1" aria-hidden />{status.label}</span>}
      </p>
      {candidate.rating && (
        <p className="mt-2 flex items-center gap-1.5 text-sm text-[var(--ink-2)]">
          <Star size={15} className="shrink-0 text-[var(--blue)]" aria-hidden />
          <span>Elefuns kunder gir modellen <strong className="font-semibold text-[var(--ink)]">{ratingLabel(candidate.rating.stars)} av 5</strong> ({countLabel(candidate.rating.count)}{candidate.rating.count < 5 ? ", så det sier ikke så mye ennå" : ""})</span>
        </p>
      )}
      {candidate.batteryFacts && <p className="mt-2 flex items-center gap-1.5 text-sm text-[var(--ink-2)]"><BatteryFull size={16} className="shrink-0 text-[var(--blue)]" aria-hidden /><span>{batteryLine(candidate.batteryFacts)}</span></p>}
      {candidate.batteryPlan && <BatteryLine plan={candidate.batteryPlan} />}
      {first && first.id !== candidate.id && (
        <div className="mt-3 text-sm text-[var(--ink-2)]">
          <p className="font-semibold text-[var(--ink)]">Sammenlignet med 1. plass</p>
          <PointList points={compareWithFirst(candidate, first)} />
        </div>
      )}
      {conditional && (
        <div className="mt-3 rounded-lg border border-[var(--warn-line)] bg-[var(--warn-bg)] px-3 py-2 text-sm text-[var(--warn-ink)]">
          <p className="font-semibold">Sjekk dette før du kjøper:</p>
          {cautions.length
            ? <ul className="mt-1 list-disc space-y-0.5 pl-5">{cautions.map((caution) => <li key={caution}>{caution}</li>)}</ul>
            : <p className="mt-1">{status.help}</p>}
        </div>
      )}
      <details open={defaultOpen} className="group mt-3 text-sm">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 font-semibold text-[var(--blue-deep)] hover:underline">
          Se innhold ({parts} {parts === 1 ? "del" : "deler"}) <ChevronDown size={15} className="transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <ul className="mt-2 divide-y divide-[var(--line)] text-[var(--ink-2)]">
          {candidate.lines.map((line) => (
            <li key={`${line.productId}-${line.kind}`} className="flex justify-between gap-3 py-1.5">
              <a href={`/produkt/${line.productId}`} className="hover:text-[var(--blue-deep)] hover:underline">{line.quantity > 1 ? `${line.quantity} × ` : ""}{cleanName(line.name)}</a>
              <span className="price shrink-0 font-normal">{money(line.price * line.quantity)}</span>
            </li>
          ))}
        </ul>
        {!!candidate.batteryOptions?.length && (
          <div className="mt-3 rounded-lg bg-[var(--well)] p-3">
            <p className="font-semibold text-[var(--ink)]">Andre batterier til denne modellen</p>
            <ul className="mt-1 space-y-2">
              {candidate.batteryOptions.slice(0, 3).map((option) => (
                <li key={option.name}><span className="font-medium text-[var(--ink)]">{optionTitle(option)}</span><PointList points={optionPoints(option)} /></li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-1 text-xs text-[var(--ink-3)]">Priser er et øyeblikksbilde fra katalogen og kan ha endret seg.</p>
      </details>
      {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
    </article>
  );
}

/** The ranked packages, first place on top. Exactly what the server ranked: no paging, no re-sorting. */
export function PackageList({ candidates, renderActions }: {
  candidates: AssistantCandidate[];
  renderActions?: (candidate: AssistantCandidate) => ReactNode;
}) {
  return (
    <div className="space-y-3">
      <details className="rounded-lg bg-[var(--well)] p-3 text-sm text-[var(--ink-2)]">
        <summary className="cursor-pointer font-semibold text-[var(--blue-deep)]">Slik velger du batteri</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">{BATTERY_EXPLAINER.map((line) => <li key={line}>{line}</li>)}</ul>
      </details>
      {candidates.map((candidate, index) => (
        <PackageCard key={candidate.id} candidate={candidate} first={candidates[0]} place={index + 1} highlight={index === 0} actions={renderActions?.(candidate)} />
      ))}
    </div>
  );
}
