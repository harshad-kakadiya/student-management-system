import { NOTE_MAX_LINES } from './studentForm.js';

const FONT = '600 13px "Noto Sans Gujarati", "Nirmala UI", "Segoe UI", sans-serif';
let ctx;

function measurer() {
  if (ctx === undefined) {
    ctx = document.createElement('canvas').getContext('2d') || null;
    if (ctx) ctx.font = FONT;
  }
  return (value) => (ctx ? ctx.measureText(value).width : value.length * 7.4);
}

/** Wrap note text into the six ruled lines on page 2 of the admission form. */
export function wrapNoteLines(text = '', maxWidth = 620) {
  const measure = measurer();
  const lines = [];
  let overflow = false;
  const push = (line) => {
    if (lines.length >= NOTE_MAX_LINES) {
      overflow = true;
      return;
    }
    lines.push(line);
  };

  for (const paragraph of String(text).split('\n')) {
    if (paragraph.trim() === '') {
      push('');
      continue;
    }
    let current = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate) <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current) push(current);
      current = word;
    }
    if (current) push(current);
  }
  return { lines, overflow };
}
