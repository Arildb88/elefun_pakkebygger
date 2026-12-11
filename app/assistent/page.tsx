import { loadCatalog } from "@/lib/catalog";
import AssistantClient from "./assistant-client";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  const products = await loadCatalog();
  return <AssistantClient products={products} />;
}
