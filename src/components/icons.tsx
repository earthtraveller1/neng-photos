import type { ReactNode } from 'react';

export const ICONS: Record<string, ReactNode> = {
    move: (
        <>
            <path d="M12 2v20M2 12h20" />
            <path d="M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3" />
        </>
    ),
    marquee: <rect x="3" y="3" width="18" height="18" rx="1" strokeDasharray="4 3" />,
    brush: (
        <>
            <path d="M17 3l4 4-8 8-4-4z" />
            <path d="M9 11c-2.5 0-4 1.7-4 4 0 2-1 3-2 3.5 4.5 2 10 0 10-5.5" />
        </>
    ),
    eraser: (
        <>
            <path d="M8 21h13" />
            <path d="M4.5 15.5l9.5-9.5a1.8 1.8 0 012.5 0l3 3a1.8 1.8 0 010 2.5L11 20H7z" />
            <path d="M9.5 10.5l4.5 4.5" />
        </>
    ),
    bucket: (
        <>
            <path d="M11 3l8 8-6.5 6.5a2 2 0 01-2.8 0L4 11.8a2 2 0 010-2.8z" />
            <path d="M8 7l3 3" />
            <path d="M20 14s2 2.4 2 3.8a2 2 0 01-4 0C18 16.4 20 14 20 14z" />
        </>
    ),
    eyedropper: (
        <>
            <path d="M14.5 4.5l5 5" />
            <path d="M13 6l5 5-8 8H6v-4z" />
            <path d="M16.5 2.5a2.1 2.1 0 013 3l-1.5 1.5-3-3z" />
        </>
    ),
    gradient: (
        <>
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M4 18l15-13M9 19l10-9M14 19l5-4" />
        </>
    ),
    rect: <rect x="4" y="5" width="16" height="14" rx="1" />,
    ellipse: <ellipse cx="12" cy="12" rx="9" ry="7" />,
    line: <path d="M4 20L20 4" />,
    text: (
        <>
            <path d="M5 5h14M12 5v14M9 19h6" />
        </>
    ),
    crop: (
        <>
            <path d="M6 2v16h16" />
            <path d="M2 6h16v16" />
        </>
    ),
    hand: <path d="M8 12V5.5a1.5 1.5 0 013 0V11m0-6.5V4a1.5 1.5 0 013 0v7m0-5a1.5 1.5 0 013 0v7m0-3a1.5 1.5 0 013 0v6c0 4-2.6 6-6 6-2.5 0-4.2-.8-5.8-2.5L5 15.5a1.6 1.6 0 012.4-2.1L8 14" />,
    zoom: (
        <>
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4M8 11h6M11 8v6" />
        </>
    ),
    eye: (
        <>
            <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z" />
            <circle cx="12" cy="12" r="2.6" />
        </>
    ),
    eyeOff: (
        <>
            <path d="M3 3l18 18" />
            <path d="M10.6 6.2A9.9 9.9 0 0112 6c6.4 0 10 6 10 6a17 17 0 01-3.3 3.9M6.6 7.7A16.6 16.6 0 002 12s3.6 6 10 6c1.4 0 2.7-.3 3.8-.8" />
        </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    duplicate: (
        <>
            <rect x="8" y="8" width="12" height="12" rx="2" />
            <path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" />
        </>
    ),
    trash: (
        <>
            <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
        </>
    ),
    up: <path d="M12 19V5M6 11l6-6 6 6" />,
    down: <path d="M12 5v14M6 13l6 6 6-6" />,
    mergeDown: (
        <>
            <path d="M12 3v10M8 9l4 4 4-4M5 20h14" />
        </>
    ),
    undo: (
        <>
            <path d="M9 14L4 9l5-5" />
            <path d="M4 9h10a6 6 0 010 12h-3" />
        </>
    ),
    redo: (
        <>
            <path d="M15 14l5-5-5-5" />
            <path d="M20 9H10a6 6 0 000 12h3" />
        </>
    ),
    swap: (
        <>
            <path d="M7 4L3 8l4 4" />
            <path d="M3 8h13a4 4 0 014 4" />
            <path d="M17 20l4-4-4-4" />
            <path d="M21 16H8a4 4 0 01-4-4" />
        </>
    ),
    flipH: (
        <>
            <path d="M12 3v18" strokeDasharray="2 3" />
            <path d="M9 7L3 17h6zM15 7l6 10h-6z" />
        </>
    ),
    flipV: (
        <>
            <path d="M3 12h18" strokeDasharray="2 3" />
            <path d="M7 9l10-6v6zM7 15l10 6v-6z" />
        </>
    ),
    rotateCcw: (
        <>
            <path d="M3 5v6h6" />
            <path d="M4.5 15a8 8 0 101.8-8.3L3 10" />
        </>
    ),
    rotateCw: (
        <>
            <path d="M21 5v6h-6" />
            <path d="M19.5 15a8 8 0 11-1.8-8.3L21 10" />
        </>
    ),
    zoomIn: (
        <>
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4M8 11h6M11 8v6" />
        </>
    ),
    zoomOut: (
        <>
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4M8 11h6" />
        </>
    ),
    fit: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
    sliders: (
        <>
            <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="8" cy="17" r="2" />
        </>
    ),
    invert: (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 3v18a9 9 0 000-18z" fill="currentColor" stroke="none" />
        </>
    ),
    save: (
        <>
            <path d="M5 3h11l4 4v14H5z" />
            <path d="M8 3v6h7V3M8 21v-7h8v7" />
        </>
    ),
    folder: <path d="M3 6a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z" />,
    image: (
        <>
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="8.5" cy="9.5" r="1.5" />
            <path d="M21 16l-5-5-8 7" />
        </>
    ),
    download: (
        <>
            <path d="M12 3v12M7 11l5 5 5-5M4 21h16" />
        </>
    ),
    close: <path d="M6 6l12 12M18 6L6 18" />,
    check: <path d="M5 12l5 5L20 7" />,
    resize: (
        <>
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M9 15l6-6M15 15V9H9" />
        </>
    )
};
