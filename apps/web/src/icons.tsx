import { HugeiconsIcon } from "@hugeicons/react";

export type IconData = Parameters<typeof HugeiconsIcon>[0]["icon"];

export function Icon({ i, size = 16, stroke = 1.6, className = "" }: { i: IconData; size?: number; stroke?: number; className?: string }) {
  return (
    <span className={`ico ${className}`}>
      <HugeiconsIcon icon={i} size={size} strokeWidth={stroke} />
    </span>
  );
}

/** Zero Code's mark: the light tile on light themes, the dark tile on dark ones (swapped in CSS). */
export function Logo({ size = 20 }: { size?: number; blink?: boolean }) {
  return (
    <span className="logo" style={{ width: size, height: size }} role="img" aria-label="Zero Code">
      <img className="logo-l" src="./logo-light.png" alt="" draggable={false} />
      <img className="logo-d" src="./logo-dark.png" alt="" draggable={false} />
    </span>
  );
}

/** The mark on home screens: the logo, large and calm, with its cursor blinking. */
export function LogoHero({ size = 52 }: { size?: number }) {
  return <span className="logo-hero"><Logo size={size} blink /></span>;
}
