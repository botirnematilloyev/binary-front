"use client";

import dynamic from "next/dynamic";

/**
 * Doska kodi alohida chunk: uni ochmagan odam yuklamaydi. `ssr: false` —
 * canvas serverda yo'q.
 */
export const BoardPanel = dynamic(() => import("./board-panel").then((module) => module.BoardPanel), {
	ssr: false,
	loading: () => <div className="h-full animate-pulse rounded-card bg-surface-subtle" />,
});
