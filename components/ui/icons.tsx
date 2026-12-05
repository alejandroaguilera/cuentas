// Íconos de trazo, 24×24, heredan color (currentColor). Uso: <IconPlus className="size-5" />
import type { SVGProps } from "react";
import type { EventKind } from "@/lib/types";

type P = SVGProps<SVGSVGElement>;

function Svg({ children, strokeWidth = 1.8, ...p }: P) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      width="1em"
      height="1em"
      {...p}
    >
      {children}
    </svg>
  );
}

export const IconPlus = (p: P) => <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>;
export const IconX = (p: P) => <Svg {...p}><path d="M6 6l12 12M18 6 6 18" /></Svg>;
export const IconCheck = (p: P) => <Svg {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></Svg>;
export const IconBack = (p: P) => <Svg {...p}><path d="M15 5l-7 7 7 7" /></Svg>;
export const IconChevronRight = (p: P) => <Svg {...p}><path d="m9 5 7 7-7 7" /></Svg>;
export const IconChevronDown = (p: P) => <Svg {...p}><path d="m5 9 7 7 7-7" /></Svg>;
export const IconCalendar = (p: P) => (
  <Svg {...p}><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></Svg>
);
export const IconPin = (p: P) => (
  <Svg {...p}><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.4" /></Svg>
);
export const IconUsers = (p: P) => (
  <Svg {...p}><circle cx="9" cy="8.5" r="3.3" /><path d="M3 19.5c.6-3.3 3-5 6-5s5.4 1.7 6 5" /><path d="M15.5 5.6a3.2 3.2 0 0 1 0 6M17.5 14.8c1.8.6 3 2.2 3.5 4.7" /></Svg>
);
export const IconImage = (p: P) => (
  <Svg {...p}><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="9.5" r="1.7" /><path d="m4 17 4.8-4.6a1.6 1.6 0 0 1 2.2 0L16 17m-2.5-2.5 1.8-1.7a1.6 1.6 0 0 1 2.2 0L20 15.2" /></Svg>
);
export const IconTrash = (p: P) => (
  <Svg {...p}><path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.8 12.2a1.5 1.5 0 0 0 1.5 1.3h6.4a1.5 1.5 0 0 0 1.5-1.3L17.5 7" /></Svg>
);
export const IconLogout = (p: P) => (
  <Svg {...p}><path d="M14 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14M10 16l-4-4 4-4M6 12h9" /></Svg>
);
export const IconWallet = (p: P) => (
  <Svg {...p}><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17v3" /><rect x="4" y="8" width="16.5" height="11" rx="2.5" /><circle cx="16" cy="13.5" r="1.2" fill="currentColor" stroke="none" /></Svg>
);
export const IconSparkle = (p: P) => (
  <Svg {...p}><path d="M12 3.5c.5 4.3 2.7 6.6 7 7-4.3.5-6.5 2.7-7 7-.5-4.3-2.7-6.5-7-7 4.3-.4 6.5-2.7 7-7Z" /></Svg>
);
export const IconAlert = (p: P) => (
  <Svg {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.8v5M12 16.2v.1" /></Svg>
);
export const IconUpload = (p: P) => <Svg {...p}><path d="M12 15V4.5M7.5 9 12 4.5 16.5 9M5 15.5v2A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5v-2" /></Svg>;
export const IconEdit = (p: P) => (
  <Svg {...p}><path d="M14.5 5.5l4 4M4.5 19.5l1-4.6L15.8 4.6a1.8 1.8 0 0 1 2.6 0l1 1a1.8 1.8 0 0 1 0 2.6L9.1 18.5l-4.6 1Z" /></Svg>
);
export const IconLink = (p: P) => (
  <Svg {...p}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2" /></Svg>
);
export const IconMail = (p: P) => (
  <Svg {...p}><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="m4.5 7 7.5 6 7.5-6" /></Svg>
);
export const IconDirections = (p: P) => (
  <Svg {...p}><path d="M11 3.6a1.4 1.4 0 0 1 2 0l7.4 7.4a1.4 1.4 0 0 1 0 2L13 20.4a1.4 1.4 0 0 1-2 0L3.6 13a1.4 1.4 0 0 1 0-2L11 3.6Z" /><path d="M9.5 14v-1.5a2 2 0 0 1 2-2h3.5M13.5 8.5l2 2-2 2" /></Svg>
);
export const IconReceipt = (p: P) => (
  <Svg {...p}><path d="M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3v-17Z" /><path d="M9 8h6M9 11.5h6M9 15h3.5" /></Svg>
);
export const IconCamera = (p: P) => (
  <Svg {...p}><path d="M4 8.5A2 2 0 0 1 6 6.5h1.8l1.4-2h5.6l1.4 2H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8.5Z" /><circle cx="12" cy="12.5" r="3.3" /></Svg>
);
export const IconUndo = (p: P) => (
  <Svg {...p}><path d="M8.5 5 4.5 9l4 4" /><path d="M4.5 9H14a5.5 5.5 0 0 1 0 11h-3" /></Svg>
);
export const IconLock = (p: P) => (
  <Svg {...p}><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></Svg>
);
export const IconArrowRight = (p: P) => <Svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>;
export const IconChevronLeft = (p: P) => <Svg {...p}><path d="m15 5-7 7 7 7" /></Svg>;
export const IconExternal = (p: P) => (
  <Svg {...p}><path d="M13.5 4.5h6v6M19.5 4.5 11 13M17 14v3.5a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2H10" /></Svg>
);

// Tipos de evento
export const IconPlane = (p: P) => (
  <Svg {...p}><path d="M10.2 13.8 4 12l1.3-1.3 6.7.2 4.3-4.6a1.9 1.9 0 0 1 2.7 2.7l-4.6 4.3.2 6.7-1.3 1.3-1.8-6.2-2.9 2.6.2 2.1-1 1-1.3-2.7-2.7-1.3 1-1 2.1.2 2.6-2.9Z" /></Svg>
);
export const IconGlass = (p: P) => (
  <Svg {...p}><path d="M6.5 4h11l-.7 6.2a4.8 4.8 0 0 1-9.6 0L6.5 4ZM12 15v5M8.5 20h7M7 8.2h10" /></Svg>
);
export const IconFork = (p: P) => (
  <Svg {...p}><path d="M7 3.5v6a2 2 0 0 0 4 0v-6M9 3.5V21M16.5 21V3.5c-2 1-3 3.5-3 6.5 0 2 1 3 3 3" /></Svg>
);
export const IconStar = (p: P) => (
  <Svg {...p}><path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6L12 4Z" /></Svg>
);

export const KIND_ICONS: Record<EventKind, (p: P) => React.ReactElement> = {
  viaje: IconPlane,
  salida: IconGlass,
  comida: IconFork,
  otro: IconStar,
};

export function KindIcon({ kind, ...p }: P & { kind: EventKind }) {
  const I = KIND_ICONS[kind] ?? IconStar;
  return <I {...p} />;
}
