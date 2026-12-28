"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@binary/ui";
import { useSession } from "@binary/session";
import { useExam } from "@/features/exam";
import { BoardPanel } from "@/features/board";

interface Workspace {
	boardOpen: boolean;
	toggleBoard: () => void;
}

const WorkspaceContext = createContext<Workspace | null>(null);

function useUserId(): number | null {
	const { status, user } = useSession();
	// Imtihon paytida doska yopiq: unda eski yechim g'oyasi bo'lishi mumkin.
	const { exam } = useExam();
	return status === "authenticated" && exam === null ? (user?.id ?? null) : null;
}

/**
 * Masala sahifasining ikki ustuni: chapda shart, o'ngda kod YOKI doska.
 *
 * Kod paneli yashiriladi, lekin olib TASHLANMAYDI: yozilgan kod, natija va
 * ketayotgan tekshiruv joyida qoladi. Doska ham shunday — birinchi marta
 * ochilgach, sahifadan ketguncha bitta sessiya bo'lib turadi.
 */
export function ProblemWorkspace({
	problemId,
	slug,
	samples,
	solution,
	children,
}: {
	problemId: number;
	slug: string;
	/** Namunalarning kirishi — doskaga qo'yish uchun. */
	samples: readonly string[];
	/** Kod yozish paneli. */
	solution: ReactNode;
	/** Shart; ichida `BoardToggle` bo'ladi. */
	children: ReactNode;
}) {
	const userId = useUserId();
	const [wanted, setWanted] = useState(false);
	const [visited, setVisited] = useState(false);
	const boardOpen = wanted && userId !== null;

	const toggleBoard = () => {
		setVisited(true);
		setWanted((current) => !current);
	};

	return (
		<WorkspaceContext.Provider value={{ boardOpen, toggleBoard }}>
			<div
				className={cn(
					"grid gap-8",
					// Doskaga joy kerak: shart torayadi, ikkalasi birga esa
					// konteynerdan chiqib, ekran kengligini egallaydi.
					boardOpen
						? "lg:mx-[calc((100%-min(1352px,100vw-3rem))/2)] lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]"
						: "lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)]",
				)}
			>
				{children}

				{/*
				 * Panel yopishib turadi: shart uzun bo'lsa ham muharrir ko'z
				 * oldida qoladi. `self-start` shart — usiz grid elementi
				 * balandlikni to'ldirish uchun cho'ziladi va `sticky` ta'sir
				 * qilmaydi.
				 */}
				<aside className="min-w-0 lg:sticky lg:top-6 lg:self-start">
					<div hidden={boardOpen}>{solution}</div>
					{visited && userId !== null && (
						<div
							hidden={!boardOpen}
							// Telefonda butun ekran: shart ostidagi doskada na joy
							// yetadi, na sahifani aylantirib bo'ladi. Kompyuterda esa
							// balandlik sarlavha bilan birga ekranga sig'adi.
							className="max-lg:fixed max-lg:inset-0 max-lg:z-50 max-lg:bg-canvas max-lg:p-3 lg:h-[calc(100dvh-7.75rem)] lg:min-h-[420px]"
						>
							<BoardPanel
								userId={userId}
								problemId={problemId}
								slug={slug}
								samples={samples}
								visible={boardOpen}
								onClose={toggleBoard}
							/>
						</div>
					)}
				</aside>
			</div>
		</WorkspaceContext.Provider>
	);
}

/** Faqat kirgan foydalanuvchiga: chizma akkauntda saqlanadi. */
export function BoardToggle() {
	const t = useTranslations("board");
	const workspace = useContext(WorkspaceContext);
	const userId = useUserId();
	if (workspace === null || userId === null) return null;
	const { boardOpen, toggleBoard } = workspace;

	return (
		<button
			type="button"
			onClick={toggleBoard}
			aria-pressed={boardOpen}
			title={t("openHint")}
			className={cn(
				"inline-flex h-8 cursor-pointer items-center justify-center gap-2 rounded-control border px-3 text-[13px] font-semibold whitespace-nowrap transition-colors",
				"focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
				boardOpen
					? "border-accent bg-accent-tint text-accent"
					: "border-border-strong text-fg hover:border-accent hover:text-accent",
			)}
		>
			<svg
				viewBox="0 0 24 24"
				className="size-4"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				aria-hidden
			>
				<path d="M4 20l1-4.5L16.5 4a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19z" />
			</svg>
			{t("open")}
		</button>
	);
}
