export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <rect width="32" height="32" rx="8" className="fill-accent" />
      <rect x="8" y="8" width="7" height="16" rx="2" fill="white" />
      <rect x="17" y="8" width="7" height="10" rx="2" fill="white" fillOpacity="0.6" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      <span className="text-[15px] font-semibold tracking-tight text-fg">CollaboraX</span>
    </span>
  );
}
