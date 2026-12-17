import { JsyButton } from "@24vlh/jsy-angular";
import {
  type JsyBookmark,
  JsyBookmarks,
  JsyReading,
  type JsyReadingLabels,
  JsyReadingSection,
  type JsyResumeRequest,
  JsySave,
} from "@24vlh/jsy-angular/content";
import { JsyField, JsyFieldControl } from "@24vlh/jsy-angular/forms";
import {
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { bellTrack, SoundJournalService } from "./sound-journal.service";

@Component({
  selector: "sound-journal",
  imports: [
    JsyButton,
    JsyBookmarks,
    JsyReading,
    JsyReadingSection,
    JsySave,
    JsyField,
    JsyFieldControl,
  ],
  providers: [SoundJournalService],
  templateUrl: "./sound-journal.component.html",
})
export class SoundJournal {
  readonly book = inject(SoundJournalService);
  readonly reading: JsyReadingLabels = {
    contents: "Sound journal",
    back: "Back to journal",
    position: (n, total) => `Part ${n} of ${total}`,
    save: "Save",
    resume: "Resume",
    read: "Read",
    progress: (n) => `${n} read`,
  };
  readonly labels = { heading: "Saved places", empty: "No bookmarks yet.", remove: "Remove" };
  readonly track = bellTrack();
  readonly captions = URL.createObjectURL(
    new Blob(
      [
        `WEBVTT

00:00.000 --> 00:04.000
A low bell fades.

00:04.000 --> 00:08.000
A higher note rings.

00:08.000 --> 00:12.000
The highest note fades.
`,
      ],
      { type: "text/vtt" },
    ),
  );
  private readonly playButton = viewChild<ElementRef<HTMLButtonElement>>("playButton");
  readonly playing = signal(false);
  readonly observed = signal<number | null>(null);
  readonly failed = signal(false);
  readonly cue = computed<JsyBookmark | null>(() => {
    const seconds = this.observed();
    if (seconds === null) return null;
    const time = String(seconds).padStart(2, "0");
    return { id: `bells-${seconds}`, version: "v1", label: `Bells · 00:${time}`, seconds };
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      URL.revokeObjectURL(this.track);
      URL.revokeObjectURL(this.captions);
    });
  }

  observe(audio: HTMLAudioElement, playback = false) {
    const t = audio.currentTime;
    if (
      audio.error ||
      audio.seeking ||
      audio.readyState < 2 ||
      !Number.isFinite(t) ||
      t >= audio.duration
    ) {
      this.observed.set(null);
      return;
    }
    this.observed.set(Math.floor(t));
    const cue = this.cue();
    if (playback && this.playing() && cue) this.book.record(cue);
  }

  seek(audio: HTMLAudioElement, seconds: number) {
    if (!Number.isFinite(seconds) || seconds < 0 || !(seconds < audio.duration)) return;
    this.playing.set(false);
    audio.pause();
    this.observed.set(null);
    audio.currentTime = seconds;
  }

  resume(audio: HTMLAudioElement, request: JsyResumeRequest) {
    const item = request.item;
    if (!this.book.current(request) || item.version !== "v1" || item.seconds === undefined) return;
    this.seek(audio, item.seconds);
    this.playButton()?.nativeElement.focus();
  }

  async play(audio: HTMLAudioElement) {
    if (!audio.paused) return audio.pause();
    try {
      await audio.play();
    } catch {
      this.book.message.set("Could not start playback. Try Play again.");
    }
  }
}
