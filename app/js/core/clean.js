// Turns a pasted terminal capture into plain lines. The number of lines never
// changes, so line numbers shown in the app match the pasted text.

// Colour and cursor sequences written by some terminal programs.
const ANSI = /\x1b(?:\[[0-9;?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-Z\\-_])/g;
const MORE = /^\s*(?:-{1,3}|<-{1,3}|\()\s*more\s*(?:-{1,3}>?|\))/i;

/**
 * Replays backspaces and carriage returns the way a terminal does: the pager
 * writes " --More-- ", then erases it with backspaces and spaces.
 */
function replay(line) {
  if (!/[\b\r]/.test(line)) return line;
  const cells = [];
  let cursor = 0;
  for (const ch of line) {
    if (ch === '\b') cursor = Math.max(0, cursor - 1);
    else if (ch === '\r') cursor = 0;
    else cells[cursor++] = ch;
  }
  return cells.join('');
}

/**
 * Returns [{ n, text, looseIndent }]. looseIndent marks lines whose leading
 * spaces cannot be trusted because a "--More--" prompt was removed from them.
 */
export function cleanLines(raw) {
  const text = String(raw).replace(/^\uFEFF/, '').replace(/\r+\n/g, '\n').replace(ANSI, '');
  // Old Mac line endings: only carriage returns, no line feeds at all.
  const source = text.includes('\n') ? text : text.replace(/\r/g, '\n');
  return source.split('\n').map((rawLine, i) => {
    let line = replay(rawLine);
    let looseIndent = false;
    while (MORE.test(line)) {
      line = line.replace(MORE, '');
      looseIndent = true;
    }
    if (looseIndent) line = line.trimStart();
    // Remaining control characters would be invisible; ^C stays readable for banners.
    line = line.replace(/\x03/g, '^C').replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').replace(/[\t\u00a0]/g, ' ');
    return { n: i + 1, text: line.trimEnd(), looseIndent };
  });
}
