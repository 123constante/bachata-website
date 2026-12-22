import type { VendorProduct } from "@/modules/vendor/types";

export const normalizeProducts = (value: unknown): VendorProduct[] => {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const name = typeof record.name === "string" ? record.name.trim() : "";
      const description = typeof record.description === "string" ? record.description.trim() : "";
      const imageUrl = typeof record.image_url === "string"
        ? record.image_url.trim()
        : typeof record.image === "string"
            ? record.image.trim()
          : "";

      const variants = Array.isArray(record.variants)
        ? record.variants
          .map((item) => (typeof item === "string" ? item.trim() : ""))
          .filter(Boolean)
        : [];

      const rawPrice = record.price;
      const price = typeof rawPrice === "number"
        ? rawPrice
        : typeof rawPrice === "string" && rawPrice.trim().length > 0
          ? Number(rawPrice)
          : null;

      if (!name) return null;

      return {
        id: typeof record.id === "string" ? record.id : undefined,
        name,
        price: Number.isFinite(price) ? price : null,
        variants,
        description: description || undefined,
        image_url: imageUrl || undefined,
      } satisfies VendorProduct;
    })
    .filter((item): item is NonNullable<typeof item> => item != null && Boolean(item.name)) as VendorProduct[];
};

const parseStringListInput = (raw: string): string[] => {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
};

export const normalizeLink = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return `https://${trimmed}`;
};
