import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

/**
 * Shared centered feedback modal for all Admin Dashboard CRUD operations.
 * Matches AquaPure primary (#087E8B) and semantic alert styling.
 */
export default function AdminPopupModal({
  popup,
  onClose,
}) {
  if (!popup?.visible) return null;

  const isError = popup.variant === "error" || popup.isError;
  const isInfo = popup.variant === "info";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4 animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isError
                  ? "bg-red-50 text-red-600"
                  : isInfo
                    ? "bg-amber-50 text-amber-600"
                    : "bg-secondary-soft text-primary"
              }`}
            >
              {isError ? (
                <AlertCircle className="h-5 w-5" />
              ) : isInfo ? (
                <Info className="h-5 w-5" />
              ) : (
                <CheckCircle2 className="h-5 w-5" />
              )}
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {popup.title || (isError ? "Action Failed" : "Updated")}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            aria-label="Close popup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {popup.message}
        </p>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-all duration-150 hover:bg-primary-hover active:scale-[0.98] cursor-pointer"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
