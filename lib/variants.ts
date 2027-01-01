import type { Money, ProductOption, ProductVariant } from "./store/types";

/** Set an option's values by name, or drop the option when there are none. Other options stay. */
export function setOption(
  options: ProductOption[],
  name: string,
  values: string[],
): ProductOption[] {
  const isMatch = (o: ProductOption) =>
    o.name.toLowerCase() === name.toLowerCase();
  const unique = values.filter(
    (v, i) =>
      values.findIndex((w) => w.toLowerCase() === v.toLowerCase()) === i,
  );
  if (!unique.length) return options.filter((o) => !isMatch(o));
  if (options.some(isMatch))
    return options.map((o) => (isMatch(o) ? { ...o, values: unique } : o));
  return [
    ...options,
    { id: `opt_${name.toLowerCase()}`, name, values: unique },
  ];
}

/** One variant per option combination. Matching existing variants keep their id and price. */
export function buildVariants(
  options: ProductOption[],
  existing: ProductVariant[],
  price: Money,
  availableForSale: boolean,
): ProductVariant[] {
  if (!options.length) return [];
  const combos = options.reduce<ProductVariant["selectedOptions"][]>(
    (all, { name, values }) =>
      all.flatMap((combo) =>
        values.map((value) => [...combo, { name, value }]),
      ),
    [[]],
  );
  return combos.map(
    (selectedOptions) =>
      existing.find(
        (v) =>
          v.selectedOptions?.length === selectedOptions.length &&
          selectedOptions.every((o) =>
            v.selectedOptions.some(
              (s) => s.name === o.name && s.value === o.value,
            ),
          ),
      ) ?? {
        id: crypto.randomUUID(),
        title: selectedOptions.map((o) => o.value).join(" / "),
        availableForSale,
        selectedOptions,
        price,
      },
  );
}
