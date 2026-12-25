"use client";

import { useContext } from "react";
import { ReviewToggle } from "@/features/review";
import { SolvedContext } from "./solved-marks";

/** Charxlash tugmasi, "yechilganmi" javobini `SolvedProvider` dan oladi. */
export function ProblemReviewToggle(props: { problemId: number; slug: string; withLabel?: boolean }) {
	return <ReviewToggle {...props} solved={useContext(SolvedContext).has(props.problemId)} />;
}
