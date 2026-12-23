/**
 * Yangi yil kuylari — musiqa qutichasi ovozida, brauzerning o'zida yasaladi.
 *
 * Audio fayl ATAYLAB yo'q: tayyor yozuv bir necha MB va litsenziya
 * talab qilardi. Bu yerda faqat notalar bor; ikkala kuy ham ("Jingle
 * Bells", 1857 va "We Wish You a Merry Christmas", xalq kuyi) jamoat
 * mulki.
 */

interface Song {
	/** Taktdagi zarblar soni. */
	meter: number;
	/** Zarb davomiyligi, soniya. */
	beat: number;
	/** Birinchi to'liq taktgacha bo'lgan zarblar. */
	pickup: number;
	/** `nota:zarb`, masalan `F#4:1.5`. */
	melody: string;
	/** Har takt uchun bitta akkord. */
	chords: string;
}

const CHORUS =
	"B4:1 B4:1 B4:2 B4:1 B4:1 B4:2 B4:1 D5:1 G4:1.5 A4:.5 B4:4 " +
	"C5:1 C5:1 C5:1.5 C5:.5 C5:1 B4:1 B4:1 B4:.5 B4:.5 B4:1 A4:1 A4:1 B4:1 A4:2 D5:2 " +
	"B4:1 B4:1 B4:2 B4:1 B4:1 B4:2 B4:1 D5:1 G4:1.5 A4:.5 B4:4 " +
	"C5:1 C5:1 C5:1.5 C5:.5 C5:1 B4:1 B4:1 B4:.5 B4:.5 D5:1 D5:1 C5:1 A4:1 G4:4 ";
const CHORUS_CHORDS = "G G G G C G A D G G G G C G D G ";

const VERSE =
	"D4:1 B4:1 A4:1 G4:1 D4:3 D4:.5 D4:.5 D4:1 B4:1 A4:1 G4:1 E4:4 " +
	"E4:1 C5:1 B4:1 A4:1 F#4:4 D5:1 D5:1 C5:1 A4:1 B4:4 " +
	"D4:1 B4:1 A4:1 G4:1 D4:4 D4:1 B4:1 A4:1 G4:1 E4:3 E4:1 " +
	"E4:1 C5:1 B4:1 A4:1 D5:1 D5:1 D5:1 D5:1 E5:1 D5:1 C5:1 A4:1 G4:2 D5:2 ";
const VERSE_CHORDS = "G G G C Am D D G G G G C Am D D G ";

export const SONGS: Song[] = [
	{
		meter: 4,
		beat: 0.36,
		pickup: 0,
		melody: VERSE + CHORUS,
		chords: VERSE_CHORDS + CHORUS_CHORDS,
	},
	{
		meter: 3,
		beat: 0.38,
		pickup: 1,
		melody:
			"D4:1 G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1 " +
			"B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:2 D4:1 " +
			"G4:1 G4:1 G4:1 F#4:2 F#4:1 G4:1 F#4:1 E4:1 D4:2 A4:1 " +
			"B4:1 A4:1 G4:1 D5:1 D4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:3 ",
		chords: "G C A D B Em D G G D Em D G D D G ",
	},
];

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function midiOf(note: string) {
	const step = STEPS[note.charAt(0)] ?? 0;
	return step + (note.includes("#") ? 1 : 0) + (Number(note.slice(-1)) + 1) * 12;
}

/** Akkord tovushlari: bas va undan yuqoridagi uchlik. */
function chordOf(name: string) {
	const root = 48 + (STEPS[name.charAt(0)] ?? 0);
	return [root, root + (name.endsWith("m") ? 3 : 4), root + 7] as const;
}

type Voice = "bell" | "soft" | "bass" | "jingle";
export interface Hit {
	at: number;
	midi: number;
	voice: Voice;
}

/** Ikkala kuyni ketma-ket bitta aylanaga yig'adi. */
export function arrange(songs: Song[] = SONGS): { hits: Hit[]; length: number } {
	const hits: Hit[] = [];
	let start = 0;

	for (const song of songs) {
		let beat = 0;
		for (const token of song.melody.trim().split(/\s+/)) {
			const [note = "C4", length = "1"] = token.split(":");
			// Bir oktava yuqorida — musiqa qutichasining tabiiy ovozi.
			hits.push({ at: start + beat * song.beat, midi: midiOf(note) + 12, voice: "bell" });
			beat += Number(length);
		}

		song.chords
			.trim()
			.split(/\s+/)
			.forEach((name, bar) => {
				const [root, third, fifth] = chordOf(name);
				const first = song.pickup + bar * song.meter;
				for (let i = 0; i < song.meter; i++) {
					const at = start + (first + i) * song.beat;
					if (i === 0) hits.push({ at, midi: root, voice: "bass" });
					else {
						hits.push({ at, midi: third + 12, voice: "soft" });
						hits.push({ at, midi: fifth + 12, voice: "soft" });
					}
					hits.push({ at, midi: 0, voice: "jingle" });
				}
			});
		// Kuylar orasida ikki zarb nafas.
		start += (beat + 2) * song.beat;
	}
	return { hits: hits.sort((a, b) => a.at - b.at), length: start };
}

/** Ovoz zanjiri: umumiy balandlik, yengil aks-sado va cheklagich. */
export function createSynth(ctx: BaseAudioContext) {
	const master = ctx.createGain();
	master.gain.value = 0.5;
	const limiter = ctx.createDynamicsCompressor();
	master.connect(limiter).connect(ctx.destination);

	const delay = ctx.createDelay(1);
	delay.delayTime.value = 0.21;
	const feedback = ctx.createGain();
	feedback.gain.value = 0.28;
	const wet = ctx.createGain();
	wet.gain.value = 0.22;
	delay.connect(feedback).connect(delay);
	delay.connect(wet).connect(master);

	const noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.08), ctx.sampleRate);
	const samples = noise.getChannelData(0);
	for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

	/** Bitta sinus: keskin boshlanadi, eksponensial so'nadi. */
	const tone = (at: number, frequency: number, level: number, decay: number, echo: boolean) => {
		const oscillator = ctx.createOscillator();
		const gain = ctx.createGain();
		oscillator.frequency.value = frequency;
		gain.gain.setValueAtTime(0.0001, at);
		gain.gain.exponentialRampToValueAtTime(level, at + 0.006);
		gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
		oscillator.connect(gain).connect(master);
		if (echo) gain.connect(delay);
		oscillator.start(at);
		oscillator.stop(at + decay + 0.02);
	};

	const play = (hit: Hit, at: number) => {
		const frequency = 440 * 2 ** ((hit.midi - 69) / 12);
		switch (hit.voice) {
			case "bell":
				tone(at, frequency, 0.26, 1.3, true);
				// Garmonik bo'lmagan oberton — metall "jaranglashi".
				tone(at, frequency * 2.76, 0.05, 0.4, false);
				break;
			case "soft":
				tone(at, frequency, 0.05, 0.45, true);
				break;
			case "bass":
				tone(at, frequency, 0.16, 0.8, false);
				tone(at, frequency * 2, 0.05, 0.5, false);
				break;
			case "jingle": {
				const source = ctx.createBufferSource();
				const filter = ctx.createBiquadFilter();
				const gain = ctx.createGain();
				source.buffer = noise;
				filter.type = "highpass";
				filter.frequency.value = 7500;
				gain.gain.setValueAtTime(0.035, at);
				gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
				source.connect(filter).connect(gain).connect(master);
				source.start(at);
				break;
			}
		}
	};
	return { master, play };
}

/** Notalar shuncha oldindan rejalashtiriladi — taymer kechiksa ham uzilmaydi. */
const LOOKAHEAD = 0.6;
const TICK_MS = 150;

/** Kuyni aylana qilib chaladi; qaytgan funksiya ohista o'chiradi. */
export function playWinterMusic(): () => void {
	const ctx = new AudioContext();
	const { master, play } = createSynth(ctx);
	const { hits, length } = arrange();
	const volume = master.gain.value;
	master.gain.setValueAtTime(0.0001, ctx.currentTime);
	master.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + 0.4);

	let index = 0;
	let origin = ctx.currentTime + 0.12;
	const schedule = () => {
		for (;;) {
			const hit = hits[index];
			if (hit === undefined) {
				index = 0;
				origin += length;
				continue;
			}
			if (origin + hit.at > ctx.currentTime + LOOKAHEAD) return;
			play(hit, Math.max(ctx.currentTime, origin + hit.at));
			index++;
		}
	};
	schedule();
	const timer = window.setInterval(schedule, TICK_MS);

	// Boshqa varaqqa o'tilganda kuy jim bo'ladi, qaytganda davom etadi.
	const onVisibility = () => {
		void (document.hidden ? ctx.suspend() : ctx.resume());
	};
	document.addEventListener("visibilitychange", onVisibility);

	return () => {
		window.clearInterval(timer);
		document.removeEventListener("visibilitychange", onVisibility);
		const now = ctx.currentTime;
		master.gain.cancelScheduledValues(now);
		master.gain.setTargetAtTime(0, now, 0.08);
		window.setTimeout(() => void ctx.close(), 450);
	};
}
