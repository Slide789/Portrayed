// "show version": only the parts the picture needs. Serial numbers and MAC
// addresses are not read.
export function parseVersion(lines) {
  const out = { hostname: null, software: null, uptime: null, members: [] };
  let inTable = false;
  let model = null;
  for (const { text } of lines) {
    let m;
    if ((m = /^(\S+) uptime is (.+)$/.exec(text))) [, out.hostname, out.uptime] = m;
    else if (!out.software && (m = /\bVersion (\d[^\s,]*)/.exec(text))) [, out.software] = m;
    else if (/^\s*Switch\s+Ports\s+Model\s/i.test(text)) inTable = true;
    else if (inTable && (m = /^[*\s]*(\d+)\s+(\d+)\s+(\S+)\s+\S+/.exec(text))) {
      out.members.push({ member: Number(m[1]), ports: Number(m[2]), model: m[3] });
    } else if (inTable && text.trim() && !/^[-\s]+$/.test(text)) inTable = false;
    if ((m = /^Model [Nn]umber\s*:\s*(\S+)/.exec(text)) || (m = /^cisco (\S+) \(.*processor/i.exec(text))) model ??= m[1];
  }
  if (!out.members.length && model) out.members.push({ member: null, ports: null, model });
  return out;
}
