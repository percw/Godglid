import type { TestSession } from '../../types';

type ProductCategory = NonNullable<TestSession['product_category']>;

const STRUCTURES = {
  no: ['Uten struktur', 'Fin lineær', 'Middels lineær', 'Grov lineær', 'Kryss', 'Skrå'],
  en: ['No structure', 'Fine linear', 'Medium linear', 'Coarse linear', 'Cross', 'Angled'],
};

// Only names that clearly say what they are get hidden; anything else in the wax box is always offered
const OTHER_USE: Partial<Record<ProductCategory, RegExp>> = {
  Paraffin: /festevoks|klister|grunnvoks|topping/i,
  Topping: /festevoks|klister|grunnvoks|^glider/i,
};

/** Quick choices for a product test: what was tested in this category before, then the usual ones. */
export function productPresets(
  category: ProductCategory,
  waxInventory: string[],
  sessions: TestSession[],
  lang: 'no' | 'en'
): string[] {
  const testedBefore = [...sessions]
    .filter((s) => s.session_type === 'Product' && s.product_category === category)
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap((s) => s.results.map((r) => r.product_name?.trim() || ''))
    .filter(Boolean);
  const usual =
    category === 'Structure' ? STRUCTURES[lang] : waxInventory.filter((w) => !OTHER_USE[category]?.test(w));
  return [...new Set([...testedBefore, ...usual])];
}
