import { createBoxTool, createLineTool, createNodeTool } from "./draw";
import { createEraserTool } from "./eraser";
import { createHandTool } from "./hand";
import { createPenTool } from "./pen";
import { createSelectTool } from "./select";
import { createTextTool } from "./text";
import type { Tool } from "./tool";

export type { BoardPointer, Tool } from "./tool";

/** Asboblar panelidagi tartib ham shu. */
export const TOOL_IDS = [
	"select",
	"hand",
	"rect",
	"diamond",
	"ellipse",
	"node",
	"arrow",
	"line",
	"pen",
	"text",
	"eraser",
] as const;
export type ToolId = (typeof TOOL_IDS)[number];

/** Har editor o'z nusxasini oladi: asbob harakat davomida holat saqlaydi. */
export function createTools(): Record<ToolId, Tool> {
	return {
		select: createSelectTool(),
		hand: createHandTool(),
		rect: createBoxTool("rect"),
		diamond: createBoxTool("diamond"),
		ellipse: createBoxTool("ellipse"),
		node: createNodeTool(),
		arrow: createLineTool("arrow"),
		line: createLineTool("line"),
		pen: createPenTool(),
		text: createTextTool(),
		eraser: createEraserTool(),
	};
}

/**
 * Tugma → asbob. `KeyboardEvent.code`, `key` EMAS: kirill
 * klaviaturasida `V` ning o'rnida "м" keladi va tugma ishlamay qolardi.
 */
export const TOOL_KEYS: Record<ToolId, string> = {
	select: "KeyV",
	hand: "KeyH",
	rect: "KeyR",
	diamond: "KeyD",
	ellipse: "KeyO",
	node: "KeyN",
	arrow: "KeyA",
	line: "KeyL",
	pen: "KeyP",
	text: "KeyT",
	eraser: "KeyE",
};
