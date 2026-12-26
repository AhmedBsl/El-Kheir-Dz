import { cn } from "@/lib/utils";

export function LogoMark({ className, size = 36 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ek-bg" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#10b981" />
          <stop offset="0.55" stopColor="#059669" />
          <stop offset="1" stopColor="#0f766e" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="46" height="46" rx="13" fill="url(#ek-bg)" />
      <rect x="1" y="1" width="46" height="46" rx="13" stroke="white" strokeOpacity="0.18" />
      <path
        d="M34.6 15.2a5.1 5.1 0 0 0-7.2 0L24 18.6l-3.4-3.4a5.1 5.1 0 0 0-7.2 7.2l9.2 9.2a2 2 0 0 0 2.8 0l9.2-9.2a5.1 5.1 0 0 0 0-7.2Z"
        fill="white"
        fillOpacity="0.96"
      />
      <path
        d="M11 27.5h6.2l2.4-4.6 3.8 8.4 2.6-5.2 1.5 1.4H37"
        stroke="#fbbf24"
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({
  className,
  compact = false,
  ar = false,
  href,
}: {
  className?: string;
  compact?: boolean;
  ar?: boolean;
  href?: string;
}) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={compact ? 34 : 38} />
      <span className="flex flex-col leading-none">
        <span className="text-[17px] font-extrabold tracking-tight text-foreground">
          {ar ? "منصة الخير" : "El-Khair DZ"}
        </span>
        {!compact ? (
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {ar ? "El-Khair DZ" : "منصة الخير"}
          </span>
        ) : null}
      </span>
    </span>
  );
  if (href) {
    return (
      <a href={href} className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {content}
      </a>
    );
  }
  return content;
}
