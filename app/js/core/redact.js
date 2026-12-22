// Removes secrets from pasted text. This runs before anything else: the
// parser, the picture and the export only ever see redacted lines, so a
// secret cannot leak from a place that forgot to hide it.
//
// When in doubt, too much is removed rather than too little. The number of
// lines stays the same, and redacting twice changes nothing.
export const REDACTED = '<redacted>';
// SNMP communities called "public" or "private" are known to everybody. The
// value is hidden like any other, but the hints need to know about it.
export const REDACTED_DEFAULT = '<redacted:default>';
const DEFAULT_COMMUNITY = /^(\s*snmp-server\s+community\s+(?:0\s+)?)"?(?:public|private)"?(?=\s|$)/i;

// The type digit of a password ("7", "9") is not secret and useful to know.
const TYPE = String.raw`(?:(?:0|4|5|6|7|8|9|10)\s+)?`;
const VALUE = String.raw`(?:"[^"]*"|\S+)`;

// The lookahead with \\1 makes "before" atomic: once it has matched as much as
// it can, it is not shortened again. Without it, "password 7 <redacted>" would
// match a second time with "7" taken for the password.
const rule = (before, after = VALUE) => new RegExp(`(?=(${before}))\\1(?!<redacted(?::default)?>)(?:${after})`, 'gi');

// Every rule keeps group 1 and replaces the rest of the match.
const COMMAND_RULES = [
  // SNMP communities, trap receivers and SNMPv3 users.
  rule(String.raw`\bsnmp-server\s+community\s+${TYPE}`),
  // SNMPv3 hosts name a user here, not a secret, but it is hidden as well.
  rule(String.raw`\bsnmp-server\s+host\s+\S+\s+(?:vrf\s+\S+\s+)?(?:(?:traps|informs)\s+)?(?:version\s+(?:1|2c|3\s+(?:auth|noauth|priv))\s+)?${TYPE}`),
  rule(String.raw`\bsnmp-server\s+(?:user|engineID|group)\b.*?\s(?:auth\s+(?:md5|sha(?:-\d+)?(?:\s+\d{3})?)|priv\s+(?:des|3des|aes(?:\s+\d{3})?))\s+${TYPE}`),
  rule(String.raw`\s(?:priv\s+(?:des|3des|aes(?:\s+\d{3})?))\s+${TYPE}`),
  // RADIUS, TACACS+, IKE, key chains, routing protocols, NTP, WLAN, MACsec.
  rule(String.raw`\b(?:tacacs|radius|tacacs-server|radius-server)\b.*?\s(?:key|pac\s+key)\s+${TYPE}`, '.+'),
  rule(String.raw`\bkey-string\s+${TYPE}`, '.+'),
  rule(String.raw`\bkey-octet-string\s+${TYPE}`, '.+'),
  rule(String.raw`\bcrypto\s+isakmp\s+key\s+${TYPE}`),
  rule(String.raw`\bkey\s+config-key\s+\S+\s+`, '.+'),
  rule(String.raw`\bpre-shared-key\s+(?:(?:local|remote|ascii-text|hexadecimal|hex|ascii|address\s+\S+(?:\s+\S+)?\s+key|hostname\s+\S+\s+key)\s+)*${TYPE}`, '.+'),
  rule(String.raw`\b(?:wpa-psk|psk|set-key)\s+(?:set-key\s+)?(?:(?:ascii|hex)\s+)?${TYPE}`, '.+'),
  rule(String.raw`\bmessage-digest-key\s+\d+\s+(?:md5|encrypt)\s+${TYPE}`, '.+'),
  rule(String.raw`\bauthentication-key\s+\d+\s+(?:md5|sha\d*|hmac-sha\S*|cmac-aes-\d+)\s+${TYPE}`),
  rule(String.raw`\bauthentication-key\s+(?!\d+\s+(?:md5|sha|hmac|cmac))${TYPE}`, '.+'),
  rule(String.raw`\b(?:standby|vrrp|glbp)\b.*?\sauthentication\s+(?:(?:md5\s+key-string|text)\s+)?${TYPE}(?!md5\b|text\b)`),
  rule(String.raw`\b(?:cak|sak|server-key|shared-secret|passphrase|preshared-key)\s+${TYPE}`, '.+'),
  // "key 7 0822455D0A16" anywhere, and "key secret" on a line of its own.
  // "key 1" inside a key chain is only a number and stays readable.
  rule(String.raw`(?<!\bisakmp\s+)\bkey\s+(?:0|5|6|7|8|9)\s+`, '.+'),
  rule(String.raw`^\s+key\s+(?!\d+\s*$|\d+\s+<redacted>|chain\b|config-key\b)`, '.+'),
  // User names and passwords inside a URL.
  rule(String.raw`\b[a-z][a-z0-9+.-]*:\/\/`, String.raw`[^\s/@]+(?=@)`),
  // Any other "password x" or "secret x", for example enable, username, line,
  // VTP, PPP, 802.1X and BGP neighbours. Encryption settings are no secrets.
  rule(String.raw`\b(?:password|secret|passwd)\s+(?:level\s+\d+\s+|encrypted\s+)?${TYPE}(?!encryption\b)`, '.+'),
];

const ANYWHERE_RULES = [
  // Notes people leave in descriptions: "PW: x", "Kennwort=x".
  rule(String.raw`\b(?:password|passwort|kennwort|passwd|passcode|pwd|pw|psk|secret|community|pin)\s*[:=]\s*`),
  // Anything that looks like a password hash or raw key material.
  rule('', String.raw`\$(?:1|5|6|8|9|14|nt|sha\d+)\$\S+`),
  rule('', String.raw`\b[0-9a-f]{16,}\b`),
  rule('', String.raw`(?<![\w/+=.-])(?=[A-Za-z0-9/+]*[A-Z])(?=[A-Za-z0-9/+]*[a-z])(?=[A-Za-z0-9/+]*\d)[A-Za-z0-9/+]{32,}={0,2}`),
];

const DUPLICATES = new RegExp(`${REDACTED}(?:\\s*${REDACTED})+`, 'g');

// Rows of "show interfaces status" and "show vlan brief" contain names, not
// commands: a port named "Secret garden" must not hide its own status.
const TABLE_ROW = /^(?:[A-Za-z]{2,}[\d/]+\s.*\s(?:connected|notconnect|disabled|err-disabled|inactive|suspended|monitoring)\s|\d{1,4}\s.*\s(?:active|suspended|act\/\w+|sus\/\w+)(?:\s|$))/;

export function redactLine(line) {
  let out = line.replace(DEFAULT_COMMUNITY, `$1${REDACTED_DEFAULT}`);
  for (const re of TABLE_ROW.test(line) ? ANYWHERE_RULES : [...COMMAND_RULES, ...ANYWHERE_RULES]) {
    out = out.replace(re, (match, before) => `${before}${REDACTED}`);
  }
  return out.replace(DUPLICATES, REDACTED);
}

/**
 * Redacts whole texts. Certificates and public keys span several lines, so
 * they need to know what came before. Takes and returns an array of strings.
 */
export function redactLines(lines) {
  let block = null; // Matches the line that ends the current multi-line secret.
  return lines.map((line) => {
    if (block) {
      if (block.test(line)) {
        block = null;
        return line;
      }
      // A new command at the left edge: the block was cut off.
      if (/^(?:!|[a-z][\w-]*(?:\s|$))/.test(line)) block = null;
      else return line.trim() ? line.replace(/\S.*/, REDACTED) : line;
    }
    if (/^\s*certificate\s+(?:self-signed|ca|rollover)?\s*[0-9A-F]*\s*(?:nvram:\S+)?$/i.test(line) && !/nvram:/i.test(line)) {
      block = /^\s*quit\s*$/i;
      return line;
    }
    if (/^\s*key-string\s*$/i.test(line)) {
      block = /^\s*(?:exit|quit)\s*$/i;
      return line;
    }
    if (/-----BEGIN [A-Z ]*(?:KEY|CERTIFICATE)-----/.test(line)) {
      block = /-----END /;
      return line;
    }
    // Hex dump lines of a certificate whose first line is missing.
    if (/^\s*(?:[0-9A-F]{8}\s+){3,}[0-9A-F]{2,8}\s*$/i.test(line)) return line.replace(/\S.*/, REDACTED);
    return redactLine(line);
  });
}
