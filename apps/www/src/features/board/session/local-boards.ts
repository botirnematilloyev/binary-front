import type { LocalBoard } from "./resolve-board";

export interface LocalBoardStore {
	read(): Promise<LocalBoard | null>;
	/** Yozilganini aytadi: xususiy rejimda yoki joy tugaganda `false`. */
	write(board: LocalBoard): Promise<boolean>;
	remove(): Promise<void>;
}

const DATABASE = "binary.boards";
const STORE = "unsent";

let database: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
	database ??= new Promise<IDBDatabase>((resolve, reject) => {
		const request = indexedDB.open(DATABASE, 1);
		request.onupgradeneeded = () => request.result.createObjectStore(STORE);
		request.onsuccess = () => {
			// Brauzer ulanishni o'zi yopsa (sayt ma'lumoti tozalangan), keyingi safar qayta ochiladi.
			request.result.onclose = () => (database = null);
			resolve(request.result);
		};
		request.onerror = () => reject(request.error);
	}).catch((error: unknown) => {
		database = null;
		throw error;
	});
	return database;
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	const transaction = (await open()).transaction(STORE, mode);
	const request = action(transaction.objectStore(STORE));
	return new Promise((resolve, reject) => {
		transaction.oncomplete = () => resolve(request.result);
		transaction.onabort = transaction.onerror = () => reject(transaction.error);
	});
}

/**
 * Yuborilmagan chizma — IndexedDB da: `localStorage` ning ~5 MB i kod
 * qoralamalari bilan bo'lishiladi va har yozishda sahifani to'xtatadi.
 *
 * Kalit foydalanuvchi bo'yicha: umumiy kompyuterda bir odamning chizmasi
 * boshqasida ochilmasligi kerak. Serverga yetgan chizma o'chiriladi,
 * ya'ni tozalash qoidasi ham kerak emas.
 */
export function createLocalBoardStore(userId: number, problemId: number): LocalBoardStore {
	const key = `${userId}:${problemId}`;
	return {
		read: () =>
			run<LocalBoard | undefined>("readonly", (store) => store.get(key)).then(
				(board) => board ?? null,
				() => null,
			),
		write: (board) =>
			run("readwrite", (store) => store.put(board, key)).then(
				() => true,
				() => false,
			),
		remove: () =>
			run("readwrite", (store) => store.delete(key)).then(
				() => undefined,
				() => undefined,
			),
	};
}
