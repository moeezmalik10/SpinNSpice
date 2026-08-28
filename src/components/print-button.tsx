"use client";

// Thermal-printer output is genuinely hardware-dependent. This renders an
// 80mm-wide HTML view and hands off to the browser's print dialog — wire up
// an ESC/POS driver here once the target printer model is known.
export function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="w-full rounded-md bg-neutral-900 py-2.5 text-sm font-medium text-white hover:bg-neutral-800"
    >
      Print receipt
    </button>
  );
}
