/**
 * `@binary/board` — chizish doskasi. React'ni ham, saytni ham bilmaydi.
 *
 * `BoardEditor` — holat va mantiq, `BoardView` — canvas va hodisalar.
 */
export { BoardEditor, type EditorState } from "./editor";
export { BoardView } from "./view";
export { FORMAT_VERSION, MAX_ELEMENTS, parseScene, serializeScene, type SceneFile } from "./format";
export { type Scene } from "./scene";
export { MAX_SIDE, measureText, type BoardElement } from "./shapes";
export {
	buildStructure,
	STRUCTURE_KINDS,
	type StructureError,
	type StructureKind,
} from "./structures";
export { COLOR_NAMES, type BoardTheme, type ColorName } from "./theme";
export { LEVELS, type BoardStyle, type Level } from "./style";
export { TOOL_IDS, TOOL_KEYS, type ToolId } from "./tools";
