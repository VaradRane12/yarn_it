"use client";

import clsx from "clsx";
import { ProductOption, ProductVariant } from "lib/store/types";
import { useRouter, useSearchParams } from "next/navigation";

type Combination = {
  id: string;
  availableForSale: boolean;
  [key: string]: string | boolean;
};

export function VariantSelector({
  options,
  variants,
}: {
  options: ProductOption[];
  variants: ProductVariant[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const combinations: Combination[] = variants.map((variant) => ({
    id: variant.id,
    availableForSale: variant.availableForSale,
    ...variant.selectedOptions.reduce(
      (accumulator, option) => ({
        ...accumulator,
        [option.name.toLowerCase()]: option.value,
      }),
      {},
    ),
  }));

  const updateOption = (name: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(name, value);
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  return options.map((option) => (
    <form key={option.id}>
      <dl className="mb-8">
        <dt className="eyebrow mb-3">{option.name}</dt>
        <dd className="flex flex-wrap gap-3">
          {option.values.map((value) => {
            const optionNameLowerCase = option.name.toLowerCase();

            // Base option params on current searchParams so we can preserve any other param state.
            const optionParams: Record<string, string> = {};
            searchParams.forEach((v, k) => (optionParams[k] = v));
            optionParams[optionNameLowerCase] = value;

            // Filter out invalid options and check if the option combination is available for sale.
            const filtered = Object.entries(optionParams).filter(
              ([key, value]) =>
                options.find(
                  (option) =>
                    option.name.toLowerCase() === key &&
                    option.values.includes(value),
                ),
            );
            const isAvailableForSale = combinations.find((combination) =>
              filtered.every(
                ([key, value]) =>
                  combination[key] === value && combination.availableForSale,
              ),
            );

            // The option is active if it's in the selected options.
            const isActive = searchParams.get(optionNameLowerCase) === value;

            return (
              <button
                formAction={() => updateOption(optionNameLowerCase, value)}
                key={value}
                aria-disabled={!isAvailableForSale}
                disabled={!isAvailableForSale}
                title={`${option.name} ${value}${!isAvailableForSale ? " (Out of Stock)" : ""}`}
                aria-pressed={isActive}
                className={clsx(
                  "flex min-w-[48px] items-center justify-center gap-2 rounded-full border-2 border-ink px-4 py-2 text-sm font-bold transition",
                  isActive ? "bg-butter shadow-chunky-sm" : "bg-white",
                  isAvailableForSale
                    ? "hover:bg-butter"
                    : "cursor-not-allowed line-through opacity-50",
                )}
              >
                {/^colou?rs?$/i.test(option.name) ? (
                  // Names CSS doesn't know (e.g. "Stone") are ignored, leaving the gradient.
                  <span
                    aria-hidden
                    className="h-5 w-5 rounded-full border-2 border-ink bg-linear-to-br from-coral via-butter to-mint"
                    style={{ background: value.replace(/\s/g, "") }}
                  />
                ) : null}
                {value}
              </button>
            );
          })}
        </dd>
      </dl>
    </form>
  ));
}
