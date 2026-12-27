import type { BoardEditor } from "../editor";
import type { Point } from "../geometry";

export interface BoardPointer {
	/** Sahna koordinatasi. */
	scene: Point;
	/** Doska chap yuqori burchagidan, CSS pikselda. */
	screen: Point;
	shift: boolean;
}

/**
 * Bitta asbob: bosishdan qo'yib yuborishgacha bo'lgan harakat.
 *
 * Harakat davomida sahna O'ZGARMAYDI — natija `editor.setPreview` bilan
 * ko'rsatiladi va faqat `onUp` da bitta amal bo'lib yoziladi. Shu tufayli
 * undo butun harakatni qaytaradi, bekor qilish esa hech narsa buzmaydi.
 */
export interface Tool {
	readonly cursor: string;
	/** Bosilmagan paytda kursor joyga qarab o'zgarsa. */
	cursorAt?(point: Point, editor: BoardEditor): string;
	onDown(pointer: BoardPointer, editor: BoardEditor): void;
	onMove(pointer: BoardPointer, editor: BoardEditor): void;
	onUp(pointer: BoardPointer, editor: BoardEditor): void;
	/** Ichki holatni tozalash. Ko'rinishni editor o'zi tozalaydi. */
	onCancel(): void;
}
