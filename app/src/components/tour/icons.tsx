import type { ReactNode } from "react";

// 화면에 쓰는 선 그림. 기기마다 모양이 다른 이모지 대신 써요
const SHAPES = {
  character: (
    <>
      <circle cx="12" cy="7.5" r="3.8" />
      <path d="M4.8 20.2c.6-4.2 3.4-6.4 7.2-6.4s6.6 2.2 7.2 6.4" />
    </>
  ),
  jacket: (
    <>
      <path d="M8.6 3.8 4 6.4 2.8 17h3.4V11M15.4 3.8 20 6.4 21.2 17h-3.4V11" />
      <path d="M8.6 3.8c.8 1.5 2 2.2 3.4 2.2s2.6-.7 3.4-2.2M6.2 11v9.2h11.6V11M12 6v14.2M6.2 17.6h11.6" />
    </>
  ),
  varsity: (
    <>
      <path d="M8.6 3.8 4 6.4 2.8 17h3.4V11M15.4 3.8 20 6.4 21.2 17h-3.4V11" />
      <path d="M8.6 3.8c.8 1.5 2 2.2 3.4 2.2s2.6-.7 3.4-2.2M6.2 11v9.2h11.6V11M6.2 17.6h11.6" />
      <path d="M14 10.4a2.3 2.3 0 1 0 0 3" />
    </>
  ),
  eye: (
    <>
      <path d="M2.4 12S6 5.8 12 5.8 21.6 12 21.6 12 18 18.2 12 18.2 2.4 12 2.4 12Z" />
      <circle cx="12" cy="12" r="2.9" />
    </>
  ),
  camera: (
    <>
      <path d="M4.4 7.4h3l1.5-2.6h6.2l1.5 2.6h3a1.8 1.8 0 0 1 1.8 1.8v8.6a1.8 1.8 0 0 1-1.8 1.8H4.4a1.8 1.8 0 0 1-1.8-1.8V9.2a1.8 1.8 0 0 1 1.8-1.8Z" />
      <circle cx="12" cy="13.2" r="3.6" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
    </>
  ),
  sunset: (
    <>
      <path d="M7.4 16.4a4.6 4.6 0 0 1 9.2 0M2.8 16.4h18.4M6.6 20.2h10.8M12 5.2v3M4.6 9.4l1.8 1.6M19.4 9.4l-1.8 1.6" />
    </>
  ),
  pencil: <path d="m4 20 1-4.4L16.2 4.4a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.4 19 4 20ZM14 6.6l3.4 3.4" />,
  map: <path d="M3 6.4 9 4l6 2.4L21 4v13.6L15 20l-6-2.4L3 20ZM9 4v13.6M15 6.4V20" />,
  note: <path d="M4 5.4A1.4 1.4 0 0 1 5.4 4h13.2A1.4 1.4 0 0 1 20 5.4v8.8L14.2 20H5.4A1.4 1.4 0 0 1 4 18.6ZM20 14.2h-4.4a1.4 1.4 0 0 0-1.4 1.4V20M8 8.8h8M8 12.6h4.6" />,
  warning: <path d="M12 4 2.8 19.6h18.4ZM12 10v4.4M12 17v.1" />,
  wheelchair: (
    <>
      <circle cx="10.4" cy="4.2" r="1.7" />
      <path d="M10.4 7.6v6h5l2.6 5M10.4 10h4M8 11.6a4.9 4.9 0 1 0 6.4 6" />
    </>
  ),
  lift: <path d="M5.4 3.4h13.2A1.4 1.4 0 0 1 20 4.8v14.4a1.4 1.4 0 0 1-1.4 1.4H5.4A1.4 1.4 0 0 1 4 19.2V4.8a1.4 1.4 0 0 1 1.4-1.4ZM12 3.4v17.2M6.4 13l1.7-2.2L9.8 13M14.2 11l1.7 2.2 1.7-2.2" />,
  contrast: (
    <>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 3.4v17.2a8.6 8.6 0 0 0 0-17.2Z" fill="currentColor" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 8h8M18 8h2M4 16h2M12 16h8" />
      <circle cx="15" cy="8" r="2.6" />
      <circle cx="9" cy="16" r="2.6" />
    </>
  ),
  open: <path d="m9 5 7 7-7 7" />,
  shut: <path d="m15 5-7 7 7 7" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  outside: <path d="M8 16 17 7M9.6 7H17v7.4" />,
} satisfies Record<string, ReactNode>;

export function Icon({ kind, size = 24 }: { kind: keyof typeof SHAPES; size?: number }) {
  return (
    <svg className="ct-icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {SHAPES[kind]}
    </svg>
  );
}
