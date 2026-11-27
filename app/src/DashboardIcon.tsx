const paths = {
  home: "m3 10 9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  runner: "M13 4a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0ZM5 11l3-3 3 1 2 4 4 1m-6-5-3 6 4 3v3m-4-6-3 4H2m12-9 2 1 3-2",
  calendar: "M7 3v4m10-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm3 10h2m4 0h2",
  metrics: "M4 19V5m0 14h16M8 15l4-5 4 2 4-6",
  membership: "m12 3 9 5v8l-9 5-9-5V8l9-5Zm0 5v8m-4-4h8",
  profile: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 20a8 8 0 0 1 16 0",
  key: "M14 8a5 5 0 1 0 0 7l2 2h3v3h3v-4l-6-6M7 11h.01",
  logout: "M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5m-1-8h11m-4-4 4 4-4 4",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  distance: "M3 17 17 3l4 4L7 21l-4-4Zm6-6 2 2m1-5 2 2",
  timer: "M9 3h6m-3 0v3m5 2 2-2M12 10v4m8 0a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  target: "M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 8-8m-1 4 1-4-4 1",
  check: "m5 12 4 4L19 6",
  chevron: "m9 6 6 6-6 6",
} as const;

export type DashboardIconName = keyof typeof paths;

export function DashboardIcon({ name }: { name: DashboardIconName }) {
  return (
    <svg
      className="dashboard-icon"
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
