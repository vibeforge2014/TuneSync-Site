import { asset } from "../../lib/assets";

type Props = {
  /** Square edge length in pixels. */
  size?: number;
  /** Show the "TuneSync" wordmark next to the mark. */
  withWordmark?: boolean;
  className?: string;
};

/**
 * The TuneSync mark: the iOS app icon, the same in both themes.
 */
export default function Logo({
  size = 32,
  withWordmark = true,
  className = "",
}: Props) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        className="relative inline-block shrink-0 overflow-hidden ring-1 ring-black/5 dark:ring-white/10"
        style={{ width: size, height: size, borderRadius: Math.round(size * 0.22) }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/logo-96.webp")} alt="" width={size} height={size} className="absolute inset-0 h-full w-full object-cover" decoding="async" />
      </span>
      {withWordmark && (
        <span className="text-base font-semibold tracking-tight">TuneSync</span>
      )}
    </span>
  );
}
