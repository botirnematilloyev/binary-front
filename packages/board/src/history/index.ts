import { invertPatch, type Patch } from "../scene";

const LIMIT = 200;

/** Sahna nusxalari emas, faqat o'zgarishlar saqlanadi. */
export class History {
	private undoStack: Patch[] = [];
	private redoStack: Patch[] = [];

	get canUndo(): boolean {
		return this.undoStack.length > 0;
	}

	get canRedo(): boolean {
		return this.redoStack.length > 0;
	}

	push(patch: Patch): void {
		this.undoStack.push(patch);
		if (this.undoStack.length > LIMIT) this.undoStack.shift();
		this.redoStack = [];
	}

	/** Sahnaga qo'llash kerak bo'lgan o'zgarish. */
	undo(): Patch | null {
		const patch = this.undoStack.pop();
		if (patch === undefined) return null;
		this.redoStack.push(patch);
		return invertPatch(patch);
	}

	redo(): Patch | null {
		const patch = this.redoStack.pop();
		if (patch === undefined) return null;
		this.undoStack.push(patch);
		return patch;
	}
}
