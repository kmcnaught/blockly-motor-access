#!/usr/bin/env tsx
/**
 * generate-dance-voice.ts
 *
 * Pre-generates every line the Dance Party stage speaks, in every locale, with
 * that locale's voice in VOICES. The game only plays the resulting files, so the
 * API key is needed here and never in the browser.
 *
 * Lines whose text and voice are unchanged are skipped, so reruns only spend
 * credits on what is new, and an interrupted run can simply be repeated.
 *
 * Env:     ELEVENLABS_API_KEY (from .env.local). Never printed. Only needs
 *          text-to-speech permission.
 * Args:    none
 * Example: npm run voice:dance
 *
 * Writes:  test/maze-game/assets/dance-voice/<locale>/<line>.wav
 *          test/maze-game/dance-voice-clips.ts          (manifest)
 *          scripts/dance-voice.json                     (record of each clip)
 */

import {createHash} from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import {allSpokenLines} from '../test/maze-game/dance-lines';
import {loadMessages, type SupportedLocale} from '../test/maze-game/messages';

const MAZE_DIR = path.resolve(__dirname, '..', 'test', 'maze-game');
const VOICE_DIR = path.join(MAZE_DIR, 'assets', 'dance-voice');
const MANIFEST = path.join(MAZE_DIR, 'dance-voice-clips.ts');
const STATE = path.join(__dirname, 'dance-voice.json');

const API = 'https://api.elevenlabs.io/v1';
const LOCALES: SupportedLocale[] = ['en', 'fr', 'es'];
const SPEECH_MODEL = 'eleven_v4';
const SAMPLE_RATE = 24000;

/** The ElevenLabs voice for each language. Changing one re-records its lines. */
const VOICES: Record<SupportedLocale, string> = {
  en: 'Bj7vTv6N0QsZ6864UzGx', // dance-party-en-scottish
  fr: '8Ju1FxsFL1NnOxEsVuOT', // dance-party-fr
  es: 'XkYWpFwQBC6BQAmOAumT', // dance-party-es
};

/** Samples quieter than this (of 32767) count as silence when trimming. */
const SILENCE_LEVEL = 330;
/** Silence kept around the speech so soft consonants aren't clipped. */
const TRIM_PADDING_MS = 60;

const WAV_HEADER_BYTES = 44;

interface ClipRecord {
  src: string;
  durationMs: number;
  voiceId: string;
}

const apiKey = process.env.ELEVENLABS_API_KEY ?? '';

/** POST JSON to ElevenLabs, throwing a key-free message on failure. */
async function post(endpoint: string, body: unknown): Promise<Response> {
  const response = await fetch(`${API}${endpoint}`, {
    method: 'POST',
    headers: {'xi-api-key': apiKey, 'Content-Type': 'application/json'},
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = (await response.text()).split(apiKey).join('[key]');
    throw new Error(
      `${endpoint.split('?')[0]} failed (${response.status}): ${detail.slice(0, 500)}`,
    );
  }
  return response;
}

/** Cut leading and trailing silence from 16-bit mono PCM. */
function trimSilence(pcm: Buffer): Buffer {
  const count = Math.floor(pcm.length / 2);
  const loud = (i: number) => Math.abs(pcm.readInt16LE(i * 2)) > SILENCE_LEVEL;
  let start = 0;
  while (start < count && !loud(start)) start++;
  if (start === count) throw new Error('ElevenLabs returned a silent clip.');
  let end = count;
  while (!loud(end - 1)) end--;
  const padding = Math.round((TRIM_PADDING_MS / 1000) * SAMPLE_RATE);
  return pcm.subarray(
    Math.max(0, start - padding) * 2,
    Math.min(count, end + padding) * 2,
  );
}

/** Wrap 16-bit mono PCM in a WAV header. */
function toWav(pcm: Buffer): Buffer {
  const header = Buffer.alloc(WAV_HEADER_BYTES);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/** URL of a clip; the hash makes browsers refetch one regenerated in place. */
function clipSrc(locale: SupportedLocale, id: string, pcm: Buffer): string {
  const hash = createHash('sha256').update(pcm).digest('hex').slice(0, 8);
  return `assets/dance-voice/${locale}/${id}.wav?v=${hash}`;
}

/** Whether the file on disk is the recording that `record` describes. */
function isRecordingOf(
  record: ClipRecord,
  locale: SupportedLocale,
  id: string,
  file: string,
): boolean {
  if (!fs.existsSync(file)) return false;
  const pcm = fs.readFileSync(file).subarray(WAV_HEADER_BYTES);
  return record.src === clipSrc(locale, id, pcm);
}

/** Generate one line and write it to disk. */
async function generateClip(
  voiceId: string,
  locale: SupportedLocale,
  id: string,
  text: string,
): Promise<ClipRecord> {
  const response = await post(
    `/text-to-speech/${voiceId}?output_format=pcm_${SAMPLE_RATE}`,
    {text, model_id: SPEECH_MODEL, language_code: locale},
  );
  const pcm = trimSilence(Buffer.from(await response.arrayBuffer()));
  fs.mkdirSync(path.join(VOICE_DIR, locale), {recursive: true});
  fs.writeFileSync(path.join(VOICE_DIR, locale, `${id}.wav`), toWav(pcm));
  return {
    src: clipSrc(locale, id, pcm),
    durationMs: Math.ceil((pcm.length / 2 / SAMPLE_RATE) * 1000),
    voiceId,
  };
}

/** Rewrite the clip table in the manifest, keeping the code above it. */
function writeManifest(clips: Record<string, ClipRecord>): void {
  const marker = 'export const DANCE_VOICE_CLIPS';
  const source = fs.readFileSync(MANIFEST, 'utf8');
  const head = source.slice(0, source.indexOf(marker));
  const rows = Object.entries(clips).map(
    ([text, {src, durationMs}]) =>
      `  ${JSON.stringify(text)}: {src: '${src}', durationMs: ${durationMs}},\n`,
  );
  fs.writeFileSync(
    MANIFEST,
    `${head}${marker}: Record<string, VoiceClip> = {\n${rows.join('')}};\n`,
  );
}

async function main(): Promise<void> {
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is not set. Check its name in .env.local.');
  }
  const recorded: Record<string, ClipRecord> = fs.existsSync(STATE)
    ? JSON.parse(fs.readFileSync(STATE, 'utf8'))
    : {};
  const save = (clips: Record<string, ClipRecord>) =>
    fs.writeFileSync(STATE, JSON.stringify(clips, null, 2) + '\n');

  const current: Record<string, ClipRecord> = {};
  for (const locale of LOCALES) {
    loadMessages(locale);
    const voiceId = VOICES[locale];
    for (const {id, text} of allSpokenLines()) {
      const existing = recorded[text];
      const file = path.join(VOICE_DIR, locale, `${id}.wav`);
      if (existing?.voiceId === voiceId && isRecordingOf(existing, locale, id, file)) {
        current[text] = existing;
        continue;
      }
      current[text] = await generateClip(voiceId, locale, id, text);
      recorded[text] = current[text];
      save(recorded);
      console.log(`${locale}  ${current[text].durationMs} ms  ${text}`);
    }
  }
  save(current);
  writeManifest(current);
  console.log(
    `${Object.keys(current).length} clips ready. Now run: npm run build:maze`,
  );
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
