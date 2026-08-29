"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateRecipeAction } from "@/app/kds/actions";
import { inputClass, btnPrimary, btnSecondary } from "@/lib/ui";
import { formatCurrency, formatQty } from "@/lib/format";

type Ingredient = { id: string; name: string; baseUnit: string };
type RecipeLine = { ingredientId: string; ingredientName: string; baseUnit: string; quantity: number };
type MenuItemWithRecipe = {
  id: string;
  name: string;
  category: string;
  price: number;
  version: number | null;
  lines: RecipeLine[];
};

function EditableLines({
  ingredients,
  menuItemId,
  initialLines,
  onDone,
}: {
  ingredients: Ingredient[];
  menuItemId: string;
  initialLines: RecipeLine[];
  onDone: () => void;
}) {
  const [lines, setLines] = useState(
    initialLines.length > 0
      ? initialLines.map((l) => ({ ingredientId: l.ingredientId, quantity: String(l.quantity) }))
      : [{ ingredientId: ingredients[0]?.id ?? "", quantity: "" }]
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function updateLine(i: number, patch: Partial<{ ingredientId: string; quantity: string }>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  function save() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await updateRecipeAction(
          menuItemId,
          lines.filter((l) => l.ingredientId && l.quantity).map((l) => ({ ingredientId: l.ingredientId, quantity: Number(l.quantity) }))
        );
        if (!result.ok) {
          setError(result.error);
          return;
        }
        router.refresh();
        onDone();
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  }

  return (
    <div className="mt-3 space-y-2 rounded-lg border border-border bg-surface-2 p-3">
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
            className="rounded-md border border-border px-2 text-sm text-muted hover:bg-elevated"
          >
            ✕
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => setLines((prev) => [...prev, { ingredientId: ingredients[0]?.id ?? "", quantity: "" }])}
        className="text-sm text-accent hover:text-accent-hover"
      >
        + Add ingredient line
      </button>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <button onClick={save} disabled={pending} className={`${btnPrimary} px-4 py-1.5`}>
          {pending ? "Saving…" : "Save as new version"}
        </button>
        <button onClick={onDone} className={`${btnSecondary} px-4 py-1.5`}>
          Cancel
        </button>
      </div>
    </div>
  );
}

export function RecipeManager({ menuItems, ingredients }: { menuItems: MenuItemWithRecipe[]; ingredients: Ingredient[] }) {
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      {menuItems.map((item) => (
        <div key={item.id} className="rounded-lg border border-border p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-text">
                {item.name} <span className="font-normal text-faint">— {item.category}</span>
              </p>
              <p className="text-xs text-muted">
                {formatCurrency(item.price)} · recipe v{item.version ?? "—"}
              </p>
            </div>
            {editingId !== item.id && (
              <button onClick={() => setEditingId(item.id)} className="text-sm text-accent hover:text-accent-hover">
                Edit recipe
              </button>
            )}
          </div>

          {editingId === item.id ? (
            <EditableLines
              ingredients={ingredients}
              menuItemId={item.id}
              initialLines={item.lines}
              onDone={() => setEditingId(null)}
            />
          ) : (
            <ul className="mt-2 text-sm text-muted">
              {item.lines.length === 0 ? (
                <li className="text-faint">No recipe defined.</li>
              ) : (
                item.lines.map((l) => (
                  <li key={l.ingredientId}>
                    {formatQty(l.quantity)} {l.baseUnit} {l.ingredientName}
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
