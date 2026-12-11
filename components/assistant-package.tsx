"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { BatteryFull, Check, ChevronDown, ShoppingCart, TriangleAlert } from "lucide-react";
import { readCart, writeCart } from "@/lib/cart";
import { cleanName } from "@/lib/store";
import { STATUS_LABELS } from "@/lib/compatibility";
import type { AssistantCandidate } from "@/lib/local-assistant-types";

export const money = (value: number) => `${new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 0 }).format(value)} kr`;

/** How many packages a list shows at first, and how many more each «Vis flere pakker» adds (FR-12). */
export const PACKAGES_PER_PAGE = 3;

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
  const packs = plan.perUnit > 1 ? ` (${plan.units} × ${plan.perUnit}-pakning)` : "";
  const time = plan.totalMinutes !== null ? ` · ca. ${Math.round(plan.totalMinutes)} min ${plan.timeWord} totalt` : "";
  return (
    <div className="mt-3 text-sm text-[var(--ink-2)]">
      {plan.batteries > 0 && (
        <p className="flex items-center gap-1.5">
          <BatteryFull size={16} className="shrink-0 text-[var(--blue)]" aria-hidden />
          <span><strong className="price font-semibold text-[var(--ink)]">{plan.batteries} batterier</strong>{packs}{time}</span>
        </p>
      )}
      {plan.totalMinutes !== null && plan.batteries > 0 && <p className="mt-0.5 pl-[22px] text-xs text-[var(--ink-3)]">Anslått{plan.basis === "stated" ? " ut fra Elefuns oppgitte tid" : " ut fra vekt og batteri"}. Faktisk tid varierer med kjørestil, vind og temperatur.</p>}
      {plan.note && <p className="mt-1 text-xs text-[var(--ink-3)]">{plan.note}</p>}
    </div>
  );
}

/** One package: name, price and status up front; the parts are folded away until asked for. */
export function PackageCard({ candidate, actions, highlight = false, defaultOpen = false }: {
  candidate: AssistantCandidate;
  actions?: ReactNode;
  highlight?: boolean;
  defaultOpen?: boolean;
}) {
  const status = STATUS_LABELS[candidate.compatibility];
  const conditional = candidate.compatibility === "CONDITIONAL";
  const cautions = candidate.cautions ?? [];
  const parts = candidate.lines.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <article className={`rounded-xl border bg-white p-4 ${highlight ? "border-[var(--blue)]" : "border-[var(--line)]"}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base leading-snug text-[var(--ink)]">{cleanName(candidate.vehicleName)}</h3>
        <span className="price shrink-0 text-lg text-[var(--ink)]">{money(candidate.total)}</span>
      </div>
      <p className="mt-2">
        {conditional
          ? <span className="status bg-[var(--warn-bg)] text-[var(--warn-ink)]" title={status.help}><TriangleAlert size={14} className="mr-1" aria-hidden />{status.label}</span>
          : <span className="status bg-[var(--ok-bg)] text-[var(--ok-ink)]" title={status.help}><Check size={14} className="mr-1" aria-hidden />{status.label}</span>}
      </p>
      {candidate.batteryPlan && <BatteryLine plan={candidate.batteryPlan} />}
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
        <p className="mt-1 text-xs text-[var(--ink-3)]">Priser er et øyeblikksbilde fra katalogen og kan ha endret seg.</p>
      </details>
      {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
    </article>
  );
}

/** Shows `PACKAGES_PER_PAGE` packages, then «Vis flere pakker» adds the same number again. */
export function PackageList({ candidates, renderActions }: {
  candidates: AssistantCandidate[];
  renderActions?: (candidate: AssistantCandidate) => ReactNode;
}) {
  const [shown, setShown] = useState(PACKAGES_PER_PAGE);
  const remaining = candidates.length - shown;
  return (
    <div className="space-y-3">
      {candidates.slice(0, shown).map((candidate, index) => (
        <PackageCard key={candidate.id} candidate={candidate} highlight={index === 0} actions={renderActions?.(candidate)} />
      ))}
      {remaining > 0 && (
        <button type="button" onClick={() => setShown((value) => value + PACKAGES_PER_PAGE)} className="btn-secondary w-full justify-center">
          Vis flere pakker ({remaining} til) <ChevronDown size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}
