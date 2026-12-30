const paths = {
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  bookmark: "M6 3h12q1 0 1 1v17l-7-5-7 5V4q0-1 1-1Z",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  close: "M5 5l14 14M5 19 19 5",
  previous: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  swipe: "M8 6 4 18M14 6l-4 12M20 6l-4 12",
  down: "M5 9l7 7 7-7",
  phone: "M7 3 3 5q0 12 16 16l2-5-6-3-2 3-5-5 2-3Z",
  map: "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16",
  share:
    "M9 12 16 6m-7 6 7 6M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  calendar: "M3 6q0-1 1-1h16q1 0 1 1v14H3ZM7 3v4m10-4v4M3 10h18m-10 5h3",
  copy: "M9 9h12v12H9ZM5 15H3V3h12v2",
  check: "M4 12l5 5L20 6",
  hand: "M9 12V5a1.6 1.6 0 0 1 3.2 0v6-2a1.5 1.5 0 0 1 3 0v2-1a1.5 1.5 0 0 1 3 0v2a1.5 1.5 0 0 1 3 0v3q0 7-7 7h-1q-3 0-5-3l-4-6q-.6-2 2-2l3 3ZM6 2Q3 5 6 8",
  again: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
};
export function Icon({
  name,
  size = 21,
}: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Logo() {
  return (
    <svg
      width="40"
      height="42"
      viewBox="0 0 44 46"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 42V8Q4 4 9 4H32Q37 4 37 9V42"
        stroke="#142f47"
        strokeWidth="4"
      />
      <path d="M10 9L31 5V42L10 38Z" fill="#008078" />
      <circle cx="19" cy="18" r="4.5" fill="white" />
      <path d="M14 33v-6q4-8 10 0l-3 6" fill="white" />
      <circle
        cx="28"
        cy="25"
        r="6"
        fill="#ffcf54"
        stroke="#142f47"
        strokeWidth="2"
      />
      <path
        d="M19 28l6 5 6-2"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
