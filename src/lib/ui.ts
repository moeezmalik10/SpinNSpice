export const inputClass =
  "w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-faint focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent transition-colors";
export const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted";
export const cardClass = "rounded-xl border border-border bg-surface p-5 shadow-lg shadow-black/20";
export const sectionTitleClass = "text-sm font-semibold text-text";

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-black hover:bg-accent-hover active:scale-[0.98] transition disabled:opacity-40 disabled:pointer-events-none disabled:active:scale-100";
export const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface-2 px-4 py-2.5 text-sm font-medium text-text hover:bg-elevated transition disabled:opacity-40 disabled:pointer-events-none";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-surface-2 hover:text-text transition disabled:opacity-40";
export const btnDanger =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-danger/30 bg-danger-soft px-4 py-2.5 text-sm font-semibold text-danger hover:bg-danger/20 transition disabled:opacity-40";
export const btnSuccess =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-success px-4 py-2.5 text-sm font-semibold text-black hover:brightness-110 active:scale-[0.98] transition disabled:opacity-40 disabled:pointer-events-none";
export const btnWarning =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-warning px-4 py-2.5 text-sm font-semibold text-black hover:brightness-110 active:scale-[0.98] transition disabled:opacity-40 disabled:pointer-events-none";
export const btnPurple =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-purple/30 bg-purple-soft px-4 py-2.5 text-sm font-semibold text-purple hover:bg-purple/20 transition disabled:opacity-40";
export const btnInfo =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-info px-3 py-1.5 text-xs font-semibold text-black hover:brightness-110 transition disabled:opacity-40";

export type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info" | "purple" | "accent";

const BADGE_TONE: Record<BadgeTone, string> = {
  neutral: "border-border bg-surface-2 text-muted",
  success: "border-success/30 bg-success-soft text-success",
  warning: "border-warning/30 bg-warning-soft text-warning",
  danger: "border-danger/30 bg-danger-soft text-danger",
  info: "border-info/30 bg-info-soft text-info",
  purple: "border-purple/30 bg-purple-soft text-purple",
  accent: "border-accent/30 bg-accent-soft text-accent",
};

export function badgeClass(tone: BadgeTone): string {
  return `inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${BADGE_TONE[tone]}`;
}

export const tableHeadClass = "border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-faint";
export const tableRowClass = "border-b border-border/60 transition-colors hover:bg-surface-2/60";
