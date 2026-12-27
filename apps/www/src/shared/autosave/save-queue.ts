export interface SaveQueueOptions<T> {
	/** Birinchi o'zgarishdan keyin ham bir oz kutamiz: har harakatga so'rov ketmasin. */
	minDelayMs: number;
	/** Ikki so'rov boshlanishi orasidagi eng kam vaqt. */
	intervalMs: number;
	/** Bu qiymat serverda allaqachon bormi — bo'lsa yuborilmaydi. */
	isSaved: (value: T) => boolean;
	send: (value: T) => Promise<void>;
	/** `send` xatosidan keyin o'sha qiymat yana yuborilsinmi. */
	shouldRetry: (error: unknown) => boolean;
}

/**
 * Serverga saqlash navbati: faqat OXIRGI qiymat, ko'pi bilan har
 * `intervalMs` da bitta so'rov, bittadan ketma-ket.
 *
 * Throttle, debounce EMAS: debounce faqat odam to'xtaganda yuboradi,
 * ya'ni yarim soat to'xtovsiz ishlagan odamning ishi serverga umuman
 * yetmasdi.
 *
 * So'rovlar KETMA-KET: oldingisi tugamaguncha keyingisi ketmaydi. Aks
 * holda eski qiymat yangisidan keyin yetib borib, uni bosib ketishi mumkin.
 */
export class SaveQueue<T> {
	private pending: { value: T } | null = null;
	private timer: ReturnType<typeof setTimeout> | null = null;
	private inFlight = false;
	private lastSentAt = 0;

	constructor(private readonly options: SaveQueueOptions<T>) {}

	schedule(value: T): void {
		this.pending = { value };
		this.arm();
	}

	/** Navbatni kutmasdan. So'rov ketayotgan bo'lsa, qiymat undan keyin ketadi. */
	flush(): void {
		if (this.pending === null || this.inFlight) return;
		this.stopTimer();
		void this.run();
	}

	/**
	 * Kutilayotgan qiymatni olib ketish — chaqiruvchi uni o'zi yuboradi.
	 * So'rov ketayotganda `null`: ikkovi teskari tartibda yetib borardi.
	 */
	take(): T | null {
		if (this.pending === null || this.inFlight || this.options.isSaved(this.pending.value)) return null;
		const { value } = this.pending;
		this.clear();
		return value;
	}

	/** Kutilayotgan qiymatni tashlash. */
	clear(): void {
		this.stopTimer();
		this.pending = null;
	}

	/** Taymerni to'xtatish; ketayotgan so'rovga tegilmaydi. */
	stopTimer(): void {
		if (this.timer !== null) clearTimeout(this.timer);
		this.timer = null;
	}

	private arm(): void {
		if (this.timer !== null || this.inFlight) return;
		const { minDelayMs, intervalMs } = this.options;
		const wait = Math.max(minDelayMs, this.lastSentAt + intervalMs - Date.now());
		this.timer = setTimeout(() => {
			this.timer = null;
			void this.run();
		}, wait);
	}

	private async run(): Promise<void> {
		const sending = this.pending;
		this.pending = null;
		if (sending === null || this.options.isSaved(sending.value)) return;

		this.inFlight = true;
		this.lastSentAt = Date.now();
		try {
			await this.options.send(sending.value);
		} catch (error) {
			// Shu orada yangirog'i kelgan bo'lsa, eskisi endi kerak emas.
			if (this.options.shouldRetry(error)) this.pending ??= sending;
		} finally {
			this.inFlight = false;
			if (this.pending !== null) this.arm();
		}
	}
}
