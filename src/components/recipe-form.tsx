"use client";

import { useState, useTransition } from "react";
import { createMenuItemAction } from "@/app/kds/actions";
import { inputClass, labelClass } from "@/lib/ui";

type Ingredient = { id: string; name: string; baseUnit: string };

export function RecipeForm({ ingredients }: { ingredients: Ingredient[] }) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [lines, setLines] = useState([{ ingredientId: ingredients[0]?.id ?? "", quantity: "" }]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  function updateLine(i: number, patch: Partial<{ ingredientId: string; quantity: string }>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    startTransition(async () => {
      try {
        const result = await createMenuItemAction({
          name,
          category,
          price: Number(price),
          lines: lines
            .filter((l) => l.ingredientId && l.quantity)
            .map((l) => ({ ingredientId: l.ingredientId, quantity: Number(l.quantity) })),
        });
        if (!result.ok) {
          setError(result.error);
          return;
        }
      } catch {
        setError("Something went wrong. Please try again.");
        return;
      }
      setSuccess(true);
      setName("");
      setCategory("");
      setPrice("");
      setLines([{ ingredientId: ingredients[0]?.id ?? "", quantity: "" }]);
    });
  }

  if (ingredients.length === 0) {
    return <p className="text-sm text-neutral-500">Add ingredients in Inventory first.</p>;
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className={labelClass}>Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required className={inputClass} />
        </div>
        <div>
          <label className={labelClass}>Category</label>
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Burgers, Fries..."
            required
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Price</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className={labelClass}>Recipe ingredients</label>
        <div className="space-y-2">
          {lines.map((line, i) => (
            <div key={i} className="flex gap-2">
              <select
                value={line.ingredientId}
                onChange={(e) => updateLine(i, { ingredientId: e.target.value })}
                className={inputClass}
              >
                {ingredients.map((ing) => (
                  <option key={ing.id} value={ing.id}>
                    {ing.name} ({ing.baseUnit})
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="qty"
                value={line.quantity}
                onChange={(e) => updateLine(i, { quantity: e.target.value })}
                className={`${inputClass} w-28`}
              />
              <button
                type="button"
                onClick={() => setLines((prev) => prev.filter((_, idx) => idx !== i))}
                className="rounded-md border border-neutral-200 px-2 text-sm text-neutral-500 hover:bg-neutral-50"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setLines((prev) => [...prev, { ingredientId: ingredients[0]?.id ?? "", quantity: "" }])}
          className="mt-2 text-sm text-orange-600 hover:text-orange-700"
        >
          + Add ingredient line
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {success && <p className="text-sm text-emerald-600">Recipe saved.</p>}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-orange-600 py-2 text-sm font-medium text-white hover:bg-orange-700 disabled:opacity-50"
      >
        {pending ? "Saving…" : "Save recipe card"}
      </button>
    </form>
  );
}
