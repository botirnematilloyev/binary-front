import type { BoardEditor } from "./editor";
import { distance, type Point } from "./geometry";

/** Ikki barmoq: orasi — zoom, o'rtasi — surish. */
export class Pinch {
	private last: { gap: number; middle: Point };

	constructor(
		private readonly editor: BoardEditor,
		private readonly fingers: Map<number, Point>,
	) {
		this.last = this.read();
	}

	update(): void {
		const next = this.read();
		this.editor.panBy(next.middle.x - this.last.middle.x, next.middle.y - this.last.middle.y);
		this.editor.zoomBy(next.gap / this.last.gap, next.middle);
		this.last = next;
	}

	private read() {
		const [a, b] = [...this.fingers.values()];
		if (a === undefined || b === undefined) throw new Error("Ikki barmoq kerak");
		// Barmoqlar bir nuqtada bo'lsa nolga bo'linmasin.
		const gap = Math.max(10, distance(a, b));
		return { gap, middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
	}
}
