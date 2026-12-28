import { describe, expect, it } from "vitest";
import { normalizeName } from "./certificate-name";

// Shu juftliklar backenddagi `certificate_test.go` da ham bor.
describe("normalizeName", () => {
	it.each([
		["  dilnoza   RAHMATULLAYEVA ", "Dilnoza Rahmatullayeva"],
		["o'tkir g`ulomov", "O‘tkir G‘ulomov"],
		["Mas'ud Sa’dullayev", "Mas’ud Sa’dullayev"],
		["karimov ali vali o'g'li", "Karimov Ali Vali o‘g‘li"],
		["дилноза раҳматуллаева", "Дилноза Раҳматуллаева"],
		["каримов али вали ўғли", "Каримов Али Вали ўғли"],
		["anna-mariya petrova", "Anna-Mariya Petrova"],
		["Ázizbek Ǵaniyev", "Ázizbek Ǵaniyev"],
	])("%s", (raw, want) => {
		expect(normalizeName(raw)).toBe(want);
		expect(normalizeName(want)).toBe(want);
	});

	it.each([
		"",
		"Dilnoza",
		"Dilnoza R",
		"Dilnoza 123",
		"Dilnoza Раҳматуллаева",
		"<b>Ali</b> Valiyev",
		"Ali- Valiyev",
		"'Ali Valiyev",
		"Ali 😀😀",
		"a b c d e f",
		`Ali ${"a".repeat(60)}`,
	])("rad etiladi: %s", (raw) => {
		expect(normalizeName(raw)).toBeNull();
	});
});
