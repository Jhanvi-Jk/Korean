import type { ButtonHTMLAttributes, ReactNode } from "react";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function levelTone(level: number): string {
  if (level <= 1) return "bg-pine-soft text-pine";
  if (level === 2) return "bg-sky-soft text-sky";
  if (level === 3) return "bg-gold-soft text-gold";
  return "bg-seal text-persimmon-deep";
}

export function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold", className)}>
      {children}
    </span>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "quiet" | "ghost" | "danger";
};

export function Button({ variant = "primary", className, type = "button", ...props }: ButtonProps) {
  const look = {
    primary: "bg-brand text-on-brand shadow-sm hover:brightness-110",
    quiet: "bg-paper-2 text-ink border border-line hover:bg-paper",
    ghost: "bg-transparent text-ink",
    danger: "bg-white text-danger border border-danger/30",
  }[variant];
  return (
    <button
      type={type}
      className={cx(
        "inline-flex min-h-12 items-center justify-center rounded-2xl px-4 font-bold disabled:opacity-40",
        look,
        className,
      )}
      {...props}
    />
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-3xl border border-line bg-paper-2 p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]", className)}>{children}</section>
  );
}

export function Bar({ value }: { value: number }) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={Math.round(width)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${width}%` }} />
    </div>
  );
}

export function PageIntro({ kicker, title, body }: { kicker?: string; title: string; body?: string }) {
  return (
    <header className="mb-4">
      {kicker ? <p className="text-xs font-bold tracking-wide text-brand uppercase">{kicker}</p> : null}
      <h1 className="mt-1 text-2xl font-bold leading-tight">{title}</h1>
      {body ? <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p> : null}
    </header>
  );
}

export function BackButton({ onClick, label = "Back" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="mb-3 min-h-11 text-sm font-bold text-brand">
      ← {label}
    </button>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <Card>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </Card>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40">
      <button type="button" className="absolute inset-0 bg-brand/40" aria-label="Close" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-3xl bg-paper p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:w-full md:max-w-lg md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="min-h-11 px-2 text-sm font-bold text-muted">
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
