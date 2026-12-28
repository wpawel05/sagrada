import { LoaderCircleIcon } from "lucide-react";

export function ShutterButton({
  label,
  onClick,
  disabled,
  isBusy,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  isBusy: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={isBusy}
      onClick={onClick}
      disabled={disabled || isBusy}
      className="group mx-auto mb-4 flex size-20 touch-manipulation cursor-pointer items-center justify-center rounded-full border-4 border-foreground p-1 outline-none select-none focus-visible:ring-4 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60"
    >
      <span className="flex size-full items-center justify-center rounded-full bg-foreground text-background transition-transform group-active:scale-90">
        {isBusy && (
          <LoaderCircleIcon
            className="size-8 animate-spin"
            aria-hidden="true"
          />
        )}
      </span>
    </button>
  );
}
