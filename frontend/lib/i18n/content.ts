import type { Lang } from "./preference";

type TranslatedLang = Exclude<Lang, "en">;
export type TranslationReview = "review_required";
export type ReviewByLocale = Partial<Record<Lang, TranslationReview>>;
export type LocalizedText = { en: string } & Partial<Record<TranslatedLang, string>>;
export type LocalizedField<Field extends string> = Record<Field, string> & Partial<Record<`${Field}_${TranslatedLang}`, string>>;
export type GuidanceScenario = LocalizedField<"title"> & { id: string };
export type GuidanceCatalog = LocalizedField<"disclaimer"> & {
  scenarios: GuidanceScenario[];
  translation_review?: ReviewByLocale;
};

export const contentReviewNotice: Record<Lang, string> = {
  en: "This translation is a draft and needs qualified linguistic review.",
  am: "ይህ ትርጉም ረቂቅ ነው። ብቃት ባለው የቋንቋ ባለሙያ መገምገም ያስፈልገዋል።",
  om: "Hiikni kun wixinee dha. Gamaaggama ogeessa afaanii gahumsa qabu barbaada.",
  ti: "እዚ ትርጉም ንድፊ እዩ። ብብቑዕ ክኢላ ቋንቋ ክግምገም የድልዮ።",
};

export function localizeField<Field extends string>(item: LocalizedField<Field>, field: Field, lang: Lang) {
  if (lang !== "en") {
    const translation = item[`${field}_${lang}` as `${Field}_${TranslatedLang}`];
    if (typeof translation === "string" && translation.trim()) return { text: translation, lang };
  }
  return { text: item[field], lang: "en" as const };
}
