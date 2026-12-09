"use client";

import type { MLCEngine } from "@mlc-ai/web-llm";

/**
 * The language model runs in the customer's browser with WebLLM (WebGPU). Model files are fetched
 * from Hugging Face straight into the browser's cache; this app's server never runs or serves a model.
 */
export const BROWSER_MODELS = [
  { id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC", label: "Liten og rask", download: "ca. 0,4 GB", memory: "ca. 1 GB grafikkminne" },
  { id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC", label: "Større, bedre tekst", download: "ca. 1 GB", memory: "ca. 1,7 GB grafikkminne" },
] as const;

export type BrowserModelId = (typeof BROWSER_MODELS)[number]["id"];
export const DEFAULT_BROWSER_MODEL: BrowserModelId = BROWSER_MODELS[0].id;

export type BrowserSupport = { ok: true } | { ok: false; reason: string };

type GpuNavigator = Navigator & { gpu?: { requestAdapter(): Promise<unknown | null> } };

/** WebGPU and the Cache API only exist in a secure context (https or localhost). */
export async function checkBrowserSupport(): Promise<BrowserSupport> {
  if (typeof window === "undefined") return { ok: false, reason: "Siden er ikke lastet i en nettleser ennå." };
  if (!window.isSecureContext) {
    return { ok: false, reason: "Siden må åpnes over en sikker tilkobling (https) for at språkmodellen skal kunne kjøre i nettleseren." };
  }
  const gpu = (navigator as GpuNavigator).gpu;
  if (!gpu) {
    return { ok: false, reason: "Nettleseren din støtter ikke WebGPU. Bruk en nyere versjon av Chrome eller Edge på PC eller Mac, eller Safari 26." };
  }
  try {
    if (!(await gpu.requestAdapter())) {
      return { ok: false, reason: "Fant ikke et grafikkort som nettleseren kan bruke. Prøv en annen maskin eller nettleser." };
    }
  } catch {
    return { ok: false, reason: "Nettleseren fikk ikke tilgang til grafikkortet." };
  }
  return { ok: true };
}

const webllm = () => import("@mlc-ai/web-llm");

export async function isModelCached(modelId: BrowserModelId) {
  try {
    return await (await webllm()).hasModelInCache(modelId);
  } catch {
    return false;
  }
}

let engine: { modelId: BrowserModelId; promise: Promise<MLCEngine> } | null = null;

/** Downloads (first time) or loads from the browser cache, reporting progress from 0 to 1. */
export function loadModel(modelId: BrowserModelId, onProgress: (progress: number, text: string) => void): Promise<MLCEngine> {
  if (engine?.modelId === modelId) return engine.promise;
  const previous = engine?.promise;
  const promise = (async () => {
    await previous?.then((old) => old.unload()).catch(() => undefined);
    const { CreateMLCEngine } = await webllm();
    return CreateMLCEngine(modelId, { initProgressCallback: (report) => onProgress(report.progress, report.text) });
  })();
  engine = { modelId, promise };
  promise.catch(() => {
    if (engine?.promise === promise) engine = null;
  });
  return promise;
}

export type ModelAnswer = { candidateId?: unknown; title?: unknown; summary?: unknown };

/** Runs the prompt and parses the JSON answer. Validation against the allowed packages is the caller's job. */
export async function generateAnswer(model: MLCEngine, prompt: string): Promise<ModelAnswer> {
  const reply = await model.chat.completions.create({
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
    temperature: 0.2,
    max_tokens: 400,
  });
  const text = (reply.choices[0]?.message?.content ?? "").replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  return JSON.parse(text) as ModelAnswer;
}
