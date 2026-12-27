"use client";

import dynamic from "next/dynamic";

/**
 * Doska kodi alohida chunk: uni ochmagan odam yuklamaydi. `ssr: false` —
 * canvas serverda yo'q.
 */
export const Board = dynamic(() => import("./board-canvas").then((module) => module.BoardCanvas), {
	ssr: false,
	loading: () => <div className="h-full animate-pulse rounded-card bg-surface-subtle" />,
});
