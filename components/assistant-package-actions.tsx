"use client";

import { useState } from "react";
import { Check, ShoppingCart } from "lucide-react";
import { readCart, writeCart } from "@/lib/cart";
import { cleanName } from "@/lib/store";
import type { AssistantCandidate } from "@/lib/local-assistant-types";

/** Puts a compatibility-checked package in the demo cart at catalog prices, without package discount (FR-09). */
export function AddPackageToCart({ candidate }: { candidate: AssistantCandidate }) {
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
    window.setTimeout(() => setAdded(false), 2200);
  }

  return (
    <button type="button" onClick={add} className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 font-bold text-slate-950 hover:bg-amber-300">
      {added ? <Check size={16} aria-hidden /> : <ShoppingCart size={16} aria-hidden />}
      {added ? "Lagt i handlevognen" : "Legg pakken i handlevogn"}
      <span className="sr-only" aria-live="polite">{added ? "Pakken er lagt i demo-handlevognen" : ""}</span>
    </button>
  );
}
