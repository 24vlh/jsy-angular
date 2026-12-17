import {
  applyBookmarkChange,
  type JsyBookmark,
  type JsyBookmarkCollection,
  type JsyBookmarkScope,
  type JsyHistoryRequest,
  type JsySaveRequest,
} from "@24vlh/jsy-angular/content";
import { computed, Injectable, signal } from "@angular/core";

@Injectable()
export class SoundJournalService {
  readonly collection = signal<JsyBookmarkCollection>({
    profileId: "guest",
    revision: 0,
    items: [],
  });
  readonly message = signal("");
  private readonly enabled = signal(false);
  private readonly last = signal<JsyBookmark | null>(null);
  readonly history = computed(() => {
    const last = this.last();
    return {
      heading: "Last playback",
      remember: "Keep playback history",
      clear: "Clear history",
      enabled: this.enabled(),
      items: last ? [last] : [],
      empty: this.enabled() ? "No playback yet." : "History is off.",
    };
  });

  current(request: JsyBookmarkScope) {
    const list = this.collection();
    return request.profileId === list.profileId && request.revision === list.revision;
  }

  save(request: JsySaveRequest) {
    const next = applyBookmarkChange(this.collection(), request);
    if (!next) return;
    this.collection.set(next);
    this.message.set(request.saved ? "Bookmark added." : "Bookmark removed.");
  }

  remember(request: JsyHistoryRequest) {
    if (!this.current(request)) return;
    this.enabled.set(request.enabled);
    this.message.set(
      request.enabled ? "Playback history on." : "History paused. Existing entries kept.",
    );
  }

  record(item: JsyBookmark) {
    if (this.enabled()) this.last.set(item);
  }

  clear(request: JsyBookmarkScope) {
    if (!this.current(request)) return;
    this.last.set(null);
    this.message.set("History cleared. Bookmarks kept.");
  }
}

// A short mono WAV keeps the exercise playable offline. A recording can replace this function.
export function bellTrack() {
  const rate = 8000;
  const samples = new Uint8Array(rate * 12);
  for (let n = 0; n < samples.length; n++) {
    const t = n / rate;
    const beat = t % 4;
    const pitch = [330, 440, 550][Math.floor(t / 4)];
    const wave = Math.sin(2 * Math.PI * pitch * t);
    samples[n] = 128 + Math.round(24 * wave * Math.exp(-beat * 1.6));
  }
  const header = new DataView(new ArrayBuffer(44));
  const size = (offset: number, n: number) => header.setUint32(offset, n, true);
  header.setUint32(0, 0x52494646); // RIFF
  size(4, 36 + samples.length);
  header.setUint32(8, 0x57415645); // WAVE
  header.setUint32(12, 0x666d7420); // fmt
  size(16, 16);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  size(24, rate);
  size(28, rate);
  header.setUint16(32, 1, true);
  header.setUint16(34, 8, true);
  header.setUint32(36, 0x64617461); // data
  size(40, samples.length);
  return URL.createObjectURL(new Blob([header, samples], { type: "audio/wav" }));
}
