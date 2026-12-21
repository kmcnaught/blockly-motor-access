/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @fileoverview The words of Dance Party: card text and spoken lines for each
 * move, in the active locale. Free of DOM code so that
 * scripts/generate-dance-voice.ts can enumerate the spoken lines from Node.
 */

import {msg} from './messages';

/**
 * Map an English dropdown value (the stable generator-side identifier, e.g.
 * "robot", "left hand") to the i18n key for its display text. The dance
 * stage receives the English value from the interpreter and uses this to
 * look up the localised word for the card and TTS.
 */
const PARAM_MSG_KEY: Record<string, Record<string, string>> = {
  dance_like_a: {
    robot: 'MAZE_DANCE_OPTION_ROBOT',
    chicken: 'MAZE_DANCE_OPTION_CHICKEN',
    jellyfish: 'MAZE_DANCE_OPTION_JELLYFISH',
  },
  pull_face: {
    silly: 'MAZE_DANCE_OPTION_SILLY',
    scary: 'MAZE_DANCE_OPTION_SCARY',
    surprised: 'MAZE_DANCE_OPTION_SURPRISED',
  },
  make_noise: {
    moo: 'MAZE_DANCE_OPTION_MOO',
    beep: 'MAZE_DANCE_OPTION_BEEP',
    roar: 'MAZE_DANCE_OPTION_ROAR',
  },
  strike_pose: {
    superhero: 'MAZE_DANCE_OPTION_SUPERHERO',
    teapot: 'MAZE_DANCE_OPTION_TEAPOT',
    statue: 'MAZE_DANCE_OPTION_STATUE',
  },
  wave: {
    'left hand': 'MAZE_DANCE_OPTION_LEFT_HAND',
    'right hand': 'MAZE_DANCE_OPTION_RIGHT_HAND',
    'both hands': 'MAZE_DANCE_OPTION_BOTH_HANDS',
  },
  step: {
    forward: 'MAZE_DANCE_OPTION_FORWARD',
    back: 'MAZE_DANCE_OPTION_BACK',
    sideways: 'MAZE_DANCE_OPTION_SIDEWAYS',
  },
};

/** Translate a dropdown value for display; fall back to the raw value if unmapped. */
function translatedParam(cmd: string, param: string | number | null): string {
  if (param === null) return '';
  const key = PARAM_MSG_KEY[cmd]?.[String(param)];
  return key ? msg(key) : String(param);
}

/** Natural-language card text for a queued move. */
export function moveLabel(cmd: string, param: string | number | null): string {
  switch (cmd) {
    case 'clap': return msg('MAZE_DANCE_LABEL_CLAP');
    case 'spin': return msg('MAZE_DANCE_LABEL_SPIN');
    case 'jump': return msg('MAZE_DANCE_LABEL_JUMP');
    case 'wiggle': return msg('MAZE_DANCE_LABEL_WIGGLE');
    case 'bow': return msg('MAZE_DANCE_LABEL_BOW');
    case 'dance_like_a': return msg('MAZE_DANCE_LABEL_LIKE_A', translatedParam(cmd, param));
    case 'pull_face': return msg('MAZE_DANCE_LABEL_PULL_FACE', translatedParam(cmd, param));
    case 'make_noise': return msg('MAZE_DANCE_LABEL_MAKE_NOISE', translatedParam(cmd, param));
    case 'strike_pose': return msg('MAZE_DANCE_LABEL_STRIKE_POSE', translatedParam(cmd, param));
    case 'wave': return msg('MAZE_DANCE_LABEL_WAVE', translatedParam(cmd, param));
    case 'step': return msg('MAZE_DANCE_LABEL_STEP', translatedParam(cmd, param));
    case 'freeze': {
      const n = Number(param);
      return n === 1 ? msg('MAZE_DANCE_LABEL_FREEZE_1') : msg('MAZE_DANCE_LABEL_FREEZE_N', n);
    }
    default: return cmd;
  }
}

/**
 * Line spoken for a move. "Dance like a ..." is spoken in full, because the
 * character is the instruction. Every other move is spoken as a short verb
 * form to keep the pacing tight; its card still shows the full phrasing.
 */
export function spokenLabel(cmd: string, param: string | number | null): string {
  switch (cmd) {
    case 'clap': return msg('MAZE_DANCE_SPOKEN_CLAP');
    case 'spin': return msg('MAZE_DANCE_SPOKEN_SPIN');
    case 'jump': return msg('MAZE_DANCE_SPOKEN_JUMP');
    case 'wiggle': return msg('MAZE_DANCE_SPOKEN_WIGGLE');
    case 'bow': return msg('MAZE_DANCE_SPOKEN_BOW');
    case 'dance_like_a': return moveLabel(cmd, param);
    case 'pull_face': return msg('MAZE_DANCE_SPOKEN_PULL_FACE');
    case 'make_noise': return msg('MAZE_DANCE_SPOKEN_MAKE_NOISE');
    case 'strike_pose': return msg('MAZE_DANCE_SPOKEN_STRIKE_POSE');
    case 'wave': return msg('MAZE_DANCE_SPOKEN_WAVE');
    case 'step': return msg('MAZE_DANCE_SPOKEN_STEP');
    case 'freeze': return msg('MAZE_DANCE_SPOKEN_FREEZE');
    default: return cmd;
  }
}

/** One distinct spoken line; `id` is a filename-safe identifier for the move. */
export interface SpokenLine {
  id: string;
  text: string;
}

/** Every line the stage can speak in the active locale. */
export function allSpokenLines(): SpokenLine[] {
  const fixed = [
    'clap', 'spin', 'jump', 'wiggle', 'bow', 'pull_face', 'make_noise',
    'strike_pose', 'wave', 'step', 'freeze',
  ].map((cmd) => ({id: cmd, text: spokenLabel(cmd, null)}));
  const danceLike = Object.keys(PARAM_MSG_KEY.dance_like_a).map((which) => ({
    id: `dance_like_a-${which}`,
    text: spokenLabel('dance_like_a', which),
  }));
  return [...fixed, ...danceLike];
}
