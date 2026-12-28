import { describe, expect, it } from "vitest";
import { nextProblem, retryDays } from "./model";

const problem = (id: number, solved: boolean, attempts: number) => ({
	id,
	ordinal: id,
	slug: `p${id}`,
	title: `P${id}`,
	solved,
	attempts,
});

describe("nextProblem", () => {
	it("urinilmagan masala urinilganidan oldin", () => {
		expect(nextProblem([problem(1, true, 1), problem(2, false, 3), problem(3, false, 0)])?.id).toBe(3);
	});
	it("urinilmagani qolmasa — yechilmagani", () => {
		expect(nextProblem([problem(1, true, 1), problem(2, false, 3)])?.id).toBe(2);
	});
	it("hammasi yechilgan", () => {
		expect(nextProblem([problem(1, true, 1)])).toBeNull();
	});
});

it("retryDays", () => {
	expect(retryDays(259_200)).toBe(3);
	expect(retryDays(undefined)).toBeNull();
});
