import s from "./site.module.css";

const colour = (c: string) => ({ "--c": `var(--${c})` }) as React.CSSProperties;

/** Four nodes, one of each shape: a person, a company, an idea and a picture. */
export function AddArt() {
  return (
    <svg viewBox="0 0 240 132" className={s.art} aria-hidden="true">
      <clipPath id="add-picture"><path d="M0-31 31 0 0 31-31 0Z" /></clipPath>
      <g transform="translate(30 44)" style={colour("c1")}>
        <circle r="27" className={s.artShape} />
        <circle cy="-7" r="6.5" className={s.artFill} />
        <path d="M-12 14a12 11 0 0 1 24 0Z" className={s.artFill} />
      </g>
      <g transform="translate(90 88)" style={colour("c2")}>
        <rect x="-26" y="-26" width="52" height="52" rx="14" className={s.artShape} />
        <path fillRule="evenodd" className={s.artFill}
          d="M-10-13a2 2 0 0 1 2-2H8a2 2 0 0 1 2 2V14H-10ZM-6-10h4v4h-4ZM2-10h4v4H2ZM-6-2h4v4h-4ZM2-2h4v4H2ZM-2.5 7h5v7h-5Z" />
      </g>
      <g transform="translate(150 44)" style={colour("c3")}>
        <path d="M-15-27H15L30 0 15 27H-15L-30 0Z" className={s.artShape} />
        <path d="M0-15A10 10 0 0 1 5.5 3.4V6h-11V3.4A10 10 0 0 1 0-15ZM-4.5 8.5h9v2.5h-9ZM-3 13.5h6V16h-6Z" className={s.artFill} />
      </g>
      <g transform="translate(208 90)" style={colour("c4")}>
        <path d="M0-31 31 0 0 31-31 0Z" className={s.artShape} />
        <g clipPath="url(#add-picture)" className={s.artFill}>
          <circle cx="7" cy="-10" r="4.5" />
          <path d="M-32 18-9-7 4 8 11 1 32 22V32H-32Z" />
        </g>
      </g>
    </svg>
  );
}

/** One node linked to three others: an arrow, a dashed line and a heavy line with its weight. */
export function ConnectArt() {
  return (
    <svg viewBox="0 0 240 132" className={s.art} aria-hidden="true">
      <g style={colour("c2")}>
        <path d="M44 60C100 50 124 20 188 20" className={s.artLine} />
        <path d="M197 20 186 14.5v11Z" className={s.artFill} />
        <circle cx="216" cy="20" r="14" className={s.artShape} />
      </g>
      <g style={colour("c3")}>
        <path d="M48 66H199" className={s.artLine} strokeDasharray="7 7" />
        <circle cx="216" cy="66" r="14" className={s.artShape} />
      </g>
      <g style={colour("c4")}>
        <path d="M44 72C100 82 124 112 199 112" className={s.artLine} style={{ strokeWidth: 6 }} />
        <rect x="102" y="85" width="28" height="22" rx="11" className={s.artFill} />
        <text x="116" y="101" className={s.artText}>8</text>
        <circle cx="216" cy="112" r="14" className={s.artShape} />
      </g>
      <circle cx="26" cy="66" r="20" className={s.artShape} style={colour("c1")} />
    </svg>
  );
}

/** Two groups side by side with room between them, one with a note. */
export function GroupArt() {
  return (
    <svg viewBox="0 0 240 132" className={s.art} aria-hidden="true">
      <g style={colour("c2")}>
        <GroupBox />
        <path d="M32 58 76 68 46 98Z" className={s.artLine} />
        <circle cx="32" cy="58" r="10" className={s.artShape} />
        <circle cx="76" cy="68" r="10" className={s.artShape} />
        <circle cx="46" cy="98" r="10" className={s.artShape} />
      </g>
      <g transform="translate(130)" style={colour("c1")}>
        <GroupBox />
        <path d="M38 100H76" className={s.artLine} />
        <path d="M70 74 76 90" className={s.artPin} />
        <circle cx="32" cy="100" r="10" className={s.artShape} />
        <circle cx="78" cy="100" r="10" className={s.artShape} />
        <rect x="40" y="42" width="54" height="32" rx="6" className={s.artNote} />
        <path d="M49 53H85M49 63H72" className={s.artNoteText} />
      </g>
    </svg>
  );
}

const GroupBox = () => (
  <>
    <path d="M4 30H94a12 12 0 0 1 12 12v74a12 12 0 0 1-12 12H16a12 12 0 0 1-12-12Z" className={s.artArea} />
    <path d="M3 31V16a7 7 0 0 1 7-7H49a7 7 0 0 1 7 7V31Z" className={s.artFill} />
    <path d="M14 20H44" className={s.artName} />
  </>
);
