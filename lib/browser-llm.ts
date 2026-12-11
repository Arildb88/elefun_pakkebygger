"use client";

/**
 * The language model runs on the customer's own machine; this app's server never runs or serves a model.
 * - Graphics card (WebGPU): WebLLM, model files from Hugging Face into the browser cache.
 * - Processor only (CPU): wllama (llama.cpp in WebAssembly) with a GGUF model from Hugging Face, for cheap laptops (FR-14).
 * Both are limited by a JSON schema to the package ids the server has checked (FR-06).
 */

export type Backend = "webgpu" | "cpu";

export type BrowserModel = {
  id: string;
  backend: Backend;
  label: string;
  download: string;
  requirement: string;
  wait: string;
  /** GGUF source for the CPU backend. */
  gguf?: { repo: string; file: string };
};

export const BROWSER_MODELS: readonly BrowserModel[] = [
  {
    id: "qwen2.5-0.5b-instruct-q4_0-cpu",
    backend: "cpu",
    label: "Standard: fungerer på alle PC-er (prosessor)",
    download: "ca. 0,4 GB",
    requirement: "ca. 1 GB ledig minne",
    wait: "Uten grafikkort tar forslaget ofte 1–2 minutter.",
    gguf: { repo: "Qwen/Qwen2.5-0.5B-Instruct-GGUF", file: "qwen2.5-0.5b-instruct-q4_0.gguf" },
  },
  {
    id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
    backend: "webgpu",
    label: "Rask, bruker grafikkortet",
    download: "ca. 0,4 GB",
    requirement: "ca. 1 GB grafikkminne",
    wait: "Forslaget tar vanligvis under et halvt minutt.",
  },
  {
    id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
    backend: "webgpu",
    label: "Bedre tekst, bruker grafikkortet",
    download: "ca. 1 GB",
    requirement: "ca. 1,7 GB grafikkminne",
    wait: "Forslaget tar vanligvis under ett minutt.",
  },
];

export const findModel = (id: string) => BROWSER_MODELS.find((model) => model.id === id) ?? BROWSER_MODELS[0];

export type BrowserSupport =
  | { ok: true; webgpu: boolean; multithread: boolean }
  | { ok: false; reason: string };

type GpuNavigator = Navigator & { gpu?: { requestAdapter(): Promise<unknown | null> } };

async function hasWebGPU() {
  const gpu = (navigator as GpuNavigator).gpu;
  if (!gpu) return false;
  try {
    return !!(await gpu.requestAdapter());
  } catch {
    return false;
  }
}

/** WebGPU, WebAssembly threads and the model caches only exist in a secure context (https or localhost). */
export async function checkBrowserSupport(): Promise<BrowserSupport> {
  if (typeof window === "undefined") return { ok: false, reason: "Siden er ikke lastet i en nettleser ennå." };
  if (!window.isSecureContext) {
    return { ok: false, reason: "Siden må åpnes over en sikker tilkobling (https) for at språkmodellen skal kunne kjøre i nettleseren." };
  }
  if (typeof WebAssembly !== "object") {
    return { ok: false, reason: "Nettleseren din kan ikke kjøre språkmodellen. Prøv en nyere versjon av Chrome, Edge, Firefox eller Safari." };
  }
  return { ok: true, webgpu: await hasWebGPU(), multithread: window.crossOriginIsolated === true };
}

/** Models this browser can run; CPU always works when the browser is supported. */
export const availableModels = (support: BrowserSupport | null) =>
  support?.ok ? BROWSER_MODELS.filter((model) => model.backend === "cpu" || support.webgpu) : [];

/** Where each model comes from, for the prototype notice. */
export const modelSourceUrl = (model: BrowserModel) =>
  model.gguf ? `https://huggingface.co/${model.gguf.repo}` : `https://huggingface.co/mlc-ai/${model.id}`;

/** The CPU model is the default: most testers run the prototype on a laptop. The graphics-card models are optional. */
export const defaultModelFor = (_support?: BrowserSupport | null) => BROWSER_MODELS.find((model) => model.backend === "cpu") ?? BROWSER_MODELS[0];

const ggufUrl = (model: BrowserModel) => `https://huggingface.co/${model.gguf!.repo}/resolve/main/${model.gguf!.file}`;

export async function isModelCached(model: BrowserModel) {
  try {
    if (model.backend === "webgpu") return await (await import("@mlc-ai/web-llm")).hasModelInCache(model.id);
    const { CacheManager } = await import("@wllama/wllama");
    return (await new CacheManager().open(ggufUrl(model))) !== null;
  } catch {
    return false;
  }
}

export type ModelAnswer = { candidateId?: unknown; title?: unknown; summary?: unknown };

export interface LocalEngine {
  modelId: string;
  generate(prompt: string, allowedIds: string[]): Promise<ModelAnswer>;
  unload(): Promise<void>;
}

/** The answer shape, with candidateId limited to the checked package ids. */
const answerSchema = (allowedIds: string[]) => ({
  type: "object",
  properties: {
    candidateId: { type: "string", enum: allowedIds },
    title: { type: "string", maxLength: 120 },
    summary: { type: "string", maxLength: 400 },
  },
  required: ["candidateId", "title", "summary"],
  additionalProperties: false,
});

const parseAnswer = (text: string) => JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "").trim()) as ModelAnswer;

type ProgressFn = (progress: number, text: string) => void;

async function loadWebGpu(model: BrowserModel, onProgress: ProgressFn): Promise<LocalEngine> {
  const { CreateMLCEngine } = await import("@mlc-ai/web-llm");
  const engine = await CreateMLCEngine(model.id, { initProgressCallback: (report) => onProgress(report.progress, report.text) });
  return {
    modelId: model.id,
    async generate(prompt, allowedIds) {
      const reply = await engine.chat.completions.create({
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object", schema: JSON.stringify(answerSchema(allowedIds)) },
        temperature: 0.2,
        max_tokens: 250,
      });
      return parseAnswer(reply.choices[0]?.message?.content ?? "");
    },
    unload: () => engine.unload(),
  };
}

async function loadCpu(model: BrowserModel, onProgress: ProgressFn): Promise<LocalEngine> {
  const [{ Wllama, LoggerWithoutDebug }, { default: wasmUrl }] = await Promise.all([
    import("@wllama/wllama"),
    import("@wllama/wllama/esm/wasm/wllama.wasm?url"),
  ]);
  const wllama = new Wllama({ default: wasmUrl }, { logger: LoggerWithoutDebug, suppressNativeLog: true });
  const mb = (bytes: number) => Math.round(bytes / 1e6);
  await wllama.loadModelFromUrl(ggufUrl(model), {
    // Same window as the WebGPU models: the prompt alone can be ~2 000 tokens (lib/package-prompt.ts).
    n_ctx: 4096,
    n_gpu_layers: 0,
    progressCallback: ({ loaded, total }) =>
      onProgress(total ? loaded / total : 0, total ? `Laster ned ${mb(loaded)} av ${mb(total)} MB` : "Laster ned …"),
  });
  onProgress(1, wllama.isMultithread() ? "Klar (flere prosessorkjerner)" : "Klar (én prosessorkjerne)");
  return {
    modelId: model.id,
    async generate(prompt, allowedIds) {
      const reply = await wllama.createChatCompletion({
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_schema", json_schema: { name: "pakkeforslag", schema: answerSchema(allowedIds), strict: true } },
        temperature: 0.2,
        max_tokens: 200,
      });
      return parseAnswer(reply.choices[0]?.message?.content ?? "");
    },
    unload: () => wllama.exit(),
  };
}

let current: { modelId: string; promise: Promise<LocalEngine> } | null = null;

/** Downloads (first time) or loads from the browser cache, reporting progress from 0 to 1. One model at a time. */
export function loadModel(model: BrowserModel, onProgress: ProgressFn): Promise<LocalEngine> {
  if (current?.modelId === model.id) return current.promise;
  const previous = current?.promise;
  const promise = (async () => {
    await previous?.then((old) => old.unload()).catch(() => undefined);
    return model.backend === "webgpu" ? loadWebGpu(model, onProgress) : loadCpu(model, onProgress);
  })();
  current = { modelId: model.id, promise };
  promise.catch(() => {
    if (current?.promise === promise) current = null;
  });
  return promise;
}
