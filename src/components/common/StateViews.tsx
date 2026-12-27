import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export function LoadingSkeleton({ rows = 5, label = 'Loading telemetry' }: { rows?: number; label?: string }) {
  return (
    <div
      className="w-full space-y-3 border border-[#26262B] bg-[#111114] p-5"
      role="status"
      aria-label={label}
    >
      <div className="flex items-center justify-between border-b border-[#26262B] pb-3">
        <div className="h-4 w-44 animate-pulse bg-[#1B1B20]" />
        <div className="h-3 w-20 animate-pulse bg-[#1B1B20]" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="grid grid-cols-12 items-center gap-3 py-1.5">
          <div className="col-span-2 h-3.5 animate-pulse bg-[#17171C]" />
          <div className="col-span-5 h-3.5 animate-pulse bg-[#17171C]" />
          <div className="col-span-3 h-3.5 animate-pulse bg-[#17171C]" />
          <div className="col-span-2 h-3.5 animate-pulse bg-[#17171C]" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center border border-dashed border-[#26262B] bg-[#111114]/70 px-6 py-12 text-center">
      <Inbox className="mb-3 h-7 w-7 text-[#8E8E96]" aria-hidden="true" />
      <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md font-mono text-xs leading-relaxed text-[#8E8E96]">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-1.5 border border-[#26262B] bg-[#17171C] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.04em] text-[#E9E9EC] transition-colors hover:border-[#FF4A0A] hover:text-[#FF4A0A]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center border border-[#FF1F3D]/45 bg-[#111114] px-6 py-12 text-center"
      role="alert"
    >
      <AlertTriangle className="mb-3 h-7 w-7 text-[#FF1F3D]" aria-hidden="true" />
      <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.04em] text-[#E9E9EC]">
        Telemetry service error
      </h3>
      <p className="mt-1.5 max-w-md font-mono text-xs leading-relaxed text-[#8E8E96]">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 border border-[#FF4A0A]/60 bg-[#FF4A0A]/10 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.04em] text-[#FF4A0A] hover:bg-[#FF4A0A]/20"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry loading
        </button>
      )}
    </div>
  );
}
