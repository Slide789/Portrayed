// Turns a pasted terminal capture into plain lines. The number of lines never
// changes, so line numbers shown in the app match the pasted text.

// Colour and cursor sequences written by some terminal programs.
const ANSI = /\x1b(?:\[[0-9;?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-Z\\-_])/g;
const MORE = /^\s*(?:-{1,3}|<-{1,3}|\()\s*more\s*(?:-{1,3}>?|\))/i;

// Commands that may start a line at the left edge. Needed when
// the indentation is gone and "interface" blocks have to be cut by content.
export const GLOBAL_ONLY = /^(?:!|interface\s|vlan\s+\d|line\s|router\s|hostname\s|end\s*$|version\s|aaa\s|username\s|enable\s|snmp-server\s|ntp\s|logging\s+(?:host|buffered|trap|console|source)|(?:tacacs|radius)(?:-server)?\s|banner\s|control-plane|vtp\s|boot[\s-]|crypto\s|clock\s|service\s|switch\s+\d|redundancy|spanning-tree\s+(?:mode|extend|vlan\s+\S+\s+priority|portfast\s+(?:edge\s+)?(?:default|bpduguard\s+default|bpdufilter\s+default)|loopguard\s+default)|ip\s+(?:http|ssh|domain|name-server|default-gateway|route|access-list|routing|classless|forward-protocol|dhcp\s+snooping\s+vlan|tacacs|radius|sla|scp)|no\s+(?:ip\s+(?:http|domain|routing|source-route)|service|aaa|vstack|logging\s+console)|access-list\s|monitor\s+session|errdisable\s|lldp\s+run|cdp\s+run|class-map|policy-map|vstack)/i;

// The first line of a block, or a line inside one.
const IN_BLOCK = /^(?:\s+\S|(?:interface|vlan|line|router|crypto|aaa|radius|tacacs)\s)/i;
const TABLE_ROW = /^(?:[A-Za-z]{2,}[\d/]+\s{2,}|\d+\s|Port\s+Name|VLAN\s+Name|[\w.-]+[>#])/;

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
  let previous = '';
  return source.split('\n').map((rawLine, i) => {
    let line = replay(rawLine);
    let looseIndent = false;
    while (MORE.test(line)) {
      line = line.replace(MORE, '');
      looseIndent = true;
    }
    if (looseIndent) {
      line = line.trimStart();
      // Give block lines their space back, so that the cleaned text can be
      // read again without knowing where the pager was.
      if (line && IN_BLOCK.test(previous) && !GLOBAL_ONLY.test(line) && !TABLE_ROW.test(line)) line = ` ${line}`;
    }
    // Remaining control characters would be invisible; ^C stays readable for banners.
    line = line.replace(/\x03/g, '^C').replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').replace(/[\t\u00a0]/g, ' ');
    if (line.trim()) previous = line;
    return { n: i + 1, text: line.trimEnd(), looseIndent };
  });
}
