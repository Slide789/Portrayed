// Finds out which command every line belongs to. People paste several outputs
// at once, with or without prompts, in any order, sometimes cut off.
import { parsePortName } from './ports.js';

const PROMPT = /^([A-Za-z0-9][\w.-]{0,62})(?:\([\w-]+\))?[#>]\s*(.*)$/;
const COMMANDS = [
  ['config', /^(?:do\s+)?(?:sh\w*\s+(?:run|star)|more\s+\S*config|wr\w*\s+t)/i],
  ['status', /^(?:do\s+)?sh\w*\s+int\w*\s+(?:.*\s)?stat/i],
  ['vlans', /^(?:do\s+)?sh\w*\s+vl\w*(?:\s+br\w*)?\s*$/i],
  ['version', /^(?:do\s+)?sh\w*\s+ver/i],
];

const HEADERS = [
  ['config', /^(?:Building configuration\.\.\.|Current configuration\s*:|Using \d+ out of \d+ bytes)/i],
  ['status', /^Port\s+Name\s+Status\s/i],
  ['vlans', /^VLAN\s+Name\s+Status\s+Ports/i],
  ['version', /^Cisco (?:IOS|Internetwork Operating System)\b/i],
];
// Lines that only make sense in a configuration, for pastes without a header.
const CONFIG_START = /^(?:version \d+\.\d+|hostname \S+|interface [A-Za-z].*\d|vlan \d[\d,-]*|!\s*$|(?:no )?service \S+|enable (?:secret|password)\s)/i;
const STATUS_ROW = /^\S+\s+(?:.*\s)?(?:connected|notconnect|disabled|err-disabled|inactive|suspended|monitoring)\s+(?:trunk|routed|unassigned|\d+)\s/i;
const VLAN_ROW = /^\d{1,4}\s+\S.*\s(?:active|suspended|act\/\w+|sus\/\w+)(?:\s|$)/;

function rowType(text) {
  if (STATUS_ROW.test(text) && parsePortName(text.split(/\s/)[0])) return 'status';
  if (VLAN_ROW.test(text)) return 'vlans';
  return null;
}

/**
 * Returns { sections: [{ type, host, command, lines }], strays }.
 * type is config, status, vlans, version or other (a command the app does not
 * read). strays are lines before the first recognised part.
 */
export function splitSections(lines) {
  const sections = [];
  const strays = [];
  let current = null;
  let host = null;
  let banner = null;

  const start = (type, command = null) => {
    current = { type, host, command, lines: [], ended: false };
    sections.push(current);
  };

  for (const line of lines) {
    const { text } = line;

    // The text of a login banner can look like anything, even like a prompt.
    if (banner) {
      current.lines.push(line);
      if (text.includes(banner)) banner = null;
      continue;
    }

    const prompt = PROMPT.exec(text);
    if (prompt) {
      host = prompt[1];
      const command = prompt[2].trim();
      if (!command) { current = null; continue; }
      const type = COMMANDS.find(([, re]) => re.test(command))?.[0] ?? 'other';
      start(type, command);
      continue;
    }

    const header = HEADERS.find(([, re]) => re.test(text))?.[0];
    // "Building configuration..." in the middle of a configuration: a second one.
    const again = header === 'config' && /^Building/i.test(text) && current?.lines.length > 2;
    if (header && (current?.type !== header || again)) start(header);
    else if (current?.type !== 'other') {
      const wanted = CONFIG_START.test(text) ? 'config' : rowType(text);
      if (wanted && (!current || current.ended || current.type !== wanted)) start(wanted);
    }

    // A second host name without "end" in between: the next file was added.
    if (current?.type === 'config') {
      const name = /^hostname\s+(\S+)/i.exec(text)?.[1];
      if (name && current.hostname && current.hostname !== name) start('config');
      if (name) current.hostname = name;
    }

    if (!current || (current.ended && text.trim())) {
      if (text.trim()) strays.push(line);
      continue;
    }
    current.lines.push(line);

    if (current.type === 'config') {
      const m = /^banner\s+(?:motd|login|exec|incoming|prompt-timeout|slip-ppp)\s+(\^C|\S)(.*)$/i.exec(text);
      // Only wait for the closing character if it really comes.
      if (m && !m[2].includes(m[1])) {
        const from = lines.indexOf(line) + 1;
        if (lines.slice(from, from + 200).some((l) => l.text.includes(m[1]))) banner = m[1];
      }
      if (/^end\s*$/i.test(text)) current.ended = true;
    }
  }
  return { sections, strays };
}
