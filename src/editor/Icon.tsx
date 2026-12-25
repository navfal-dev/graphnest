const PATHS = {
  select: "M5 3l14 7.5-6.2 1.8L10 18.5z",
  node: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9v6M9 12h6",
  connect: "M6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM8.3 15.7l7.4-7.4",
  group: "M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M9.5 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM14.5 12a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z",
  note: "M4 4h16v11l-5 5H4zM15 20v-5h5",
  undo: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  redo: "m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13",
  edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  trash: "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  eyeOff: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 3l18 18",
  sidebar: "M3 5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9 4v16",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
  sliders: "M4 8h8M18 8h2M4 16h2M12 16h8M15 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM9 13a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
  page: "M6 3h9l4 4v14H6zM14 3v5h5",
  plus: "M12 5v14M5 12h14",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  chevron: "m6 9 6 6 6-6",
  image: "M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5M15.5 8a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z",
  link: "M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1",
  swap: "M7 7h13l-4-4M17 17H4l4 4",
  signOut: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  check: "m5 12.5 4.5 4.5L19 7.5",
  progress: "M12 4a8 8 0 1 0 8 8",
  cloudOff: "M4 4l16 16M8 8.5a5 5 0 0 0-1.5 9.700H17M11.500 6a6 6 0 0 1 6.200 4.700 3.800 3.800 0 0 1 2.800 5.300",
  alert: "M12 5v8M12 18.500h.01",
  star: "m12 3 2.780 5.640 6.220.900-4.500 4.390 1.060 6.200L12 17.200l-5.560 2.930 1.060-6.200L3 9.540l6.220-.900z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === "more" ? 3 : 1.9}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
