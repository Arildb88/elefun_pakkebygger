import type { CatalogProduct } from "@/lib/catalog-types";
import { rules } from "@/lib/compatibility";

export const ASSISTANT_CATEGORIES = {
  car: "RC-bil",
  boat: "Båt",
  plane: "Fly",
  drone: "Drone med kamera",
  fpv: "FPV-drone",
} as const;

export type AssistantVehicleType = keyof typeof ASSISTANT_CATEGORIES;

export function getVehicleSubcategories(vehicle: CatalogProduct, products: CatalogProduct[]): string[] {
  const name = vehicle.name.toLowerCase();
  const subcategories = new Set<string>();

  if (vehicle.vehicleType === "car") {
    if (/crawler/.test(name)) subcategories.add("Crawler");
    if (/buggy|typhon/.test(name)) subcategories.add("Buggy");
    if (/truggy/.test(name)) subcategories.add("Truggy");
    if (/kraton|monster ?truck/.test(name)) subcategories.add("Monstertruck");
    if (/mojave|desert/.test(name)) subcategories.add("Deserttruck");
    if (/4wd/.test(name)) subcategories.add("4WD");
  }

  if (vehicle.vehicleType === "boat") {
    subcategories.add("Racerbåt / speedbåt");
    const rule = rules[vehicle.id];
    const cells = new Set((rule?.batteryIds ?? [])
      .map((id) => products.find((product) => product.id === id)?.cells)
      .filter((value): value is number => typeof value === "number")
      .map((value) => value * vehicle.batteryCount));
    for (const count of cells) subcategories.add(`${count}S-oppsett`);
    if (vehicle.batteryCount > 1) subcategories.add("Dobbeltbatteri");
  }

  if (vehicle.vehicleType === "plane") {
    if (/\bBNF\b/i.test(vehicle.name)) subcategories.add("BNF");
    if (/\bPNP\b/i.test(vehicle.name)) subcategories.add("PNP");
    if (/corsair|mustang|zero|se\.5|spitfire/i.test(vehicle.name)) subcategories.add("Skala-/warbirdfly");
  }

  if (vehicle.vehicleType === "drone") {
    if (/\bair\b/i.test(vehicle.name)) subcategories.add("DJI Air");
    if (/\bmini\b/i.test(vehicle.name)) subcategories.add("DJI Mini");
    if (/flip/i.test(vehicle.name)) subcategories.add("DJI Flip");
    if (/neo/i.test(vehicle.name)) subcategories.add("DJI Neo");
    if (/lito/i.test(vehicle.name)) subcategories.add("DJI Lito");
  }

  if (vehicle.vehicleType === "fpv") {
    const fpvType = vehicle.tags.find((tag) => tag.startsWith("fpv:"))?.slice(4);
    const label = fpvType === "whoop" ? "Whoop" : fpvType === "freestyle" ? "Freestyle" : fpvType === "longrange" ? "Long range" : null;
    if (label) subcategories.add(label);
  }

  return [...subcategories];
}
