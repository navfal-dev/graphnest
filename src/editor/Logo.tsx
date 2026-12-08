export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <path d="M6 19 L13 7 L21 16 Z" fill="none" stroke="var(--accent)" strokeWidth="1.5" />
        <circle cx="6" cy="19" r="3.2" fill="#A78BFA" />
        <circle cx="13" cy="7" r="3.2" fill="#2DD4BF" />
        <circle cx="21" cy="16" r="3.2" fill="#FBBF24" />
      </svg>
      {compact ? <span className="visually-hidden">Graphnest</span> : (
        <span style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 18 }}>Graphnest</span>
      )}
    </span>
  );
}
