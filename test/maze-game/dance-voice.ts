/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @fileoverview Speaks Dance Party lines. Plays the pre-recorded clip for a
 * line when there is one, and otherwise uses the browser's built-in voice.
 *
 * Clips are looked up by their exact text, so a line whose wording has changed
 * since the clips were generated is spoken by the browser voice rather than
 * playing an out-of-date recording.
 */

import {DANCE_VOICE_CLIPS, type VoiceClip} from './dance-voice-clips';

/** How long past its own length a clip may take (e.g. loading) before we give up on it. */
const CLIP_GRACE_MS = 1500;

/**
 * Longest wait for the browser voice, whose `end` event is not reliable:
 * a start-up allowance plus a generous time per character.
 */
const SYNTH_BASE_MS = 1000;
const SYNTH_MS_PER_CHAR = 120;

/** Speaks one line at a time; starting a line silences the previous one. */
export class DanceVoice {
  /**
   * Reused for every clip: iOS only lets an element play outside a user
   * gesture once that same element has been played inside one.
   */
  private audio: HTMLAudioElement | null = null;
  private readonly preloaded = new Set<string>();
  /** Settles the line in progress, or null when idle. */
  private finishCurrent: (() => void) | null = null;

  /** Length of the clip for a line, or null if the browser voice will speak it. */
  clipSeconds(text: string): number | null {
    const clip = this.clipFor(text);
    return clip ? clip.durationMs / 1000 : null;
  }

  /** Warm the HTTP cache so clips start promptly. */
  preload(texts: string[]): void {
    for (const text of texts) {
      const src = this.clipFor(text)?.src;
      if (!src || this.preloaded.has(src)) continue;
      this.preloaded.add(src);
      // Best effort: a failure here resurfaces, and is handled, at play time.
      fetch(src)
        .then((response) => response.blob())
        .catch(() => this.preloaded.delete(src));
    }
  }

  /**
   * Speak a line. The promise resolves when the line ends, fails, is
   * cancelled, or overruns its time limit; it never rejects.
   */
  speak(text: string): Promise<void> {
    this.cancel();
    return new Promise((resolve) => {
      let settled = false;
      let limit: ReturnType<typeof setTimeout> | undefined;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(limit);
        this.finishCurrent = null;
        resolve();
      };
      const setLimit = (ms: number) => {
        clearTimeout(limit);
        // Silence it too, so that a slow clip can't start after its move is over.
        limit = setTimeout(() => this.cancel(), ms);
      };
      this.finishCurrent = finish;

      let usingSynth = false;
      const useSynth = () => {
        // A failed clip can report through both play() and the error event,
        // and may do so after this line has been cancelled.
        if (settled || usingSynth) return;
        usingSynth = true;
        setLimit(SYNTH_BASE_MS + text.length * SYNTH_MS_PER_CHAR);
        this.synthesize(text, finish);
      };

      const clip = this.clipFor(text);
      if (!clip) {
        useSynth();
        return;
      }
      setLimit(clip.durationMs + CLIP_GRACE_MS);
      const audio = (this.audio ??= new Audio());
      audio.onended = finish;
      audio.onerror = useSynth;
      audio.src = clip.src;
      audio.play().catch(useSynth);
    });
  }

  /** Silence the line in progress, if any. */
  cancel(): void {
    this.finishCurrent?.();
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
    }
    window.speechSynthesis?.cancel();
  }

  private clipFor(text: string): VoiceClip | undefined {
    return DANCE_VOICE_CLIPS[text];
  }

  /** Speak with the browser's default voice; done at once if it has none. */
  private synthesize(text: string, onDone: () => void): void {
    const synth = window.speechSynthesis;
    if (!synth) {
      onDone();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = onDone;
    utterance.onerror = onDone;
    synth.speak(utterance);
  }
}
