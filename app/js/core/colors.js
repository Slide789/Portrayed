// One colour per VLAN. The number is always written next to it, so repeated
// colours in large networks cannot be mistaken for each other.
export const VLAN_TEXT = '#10161C';
const DEFAULT_VLAN = '#D3DAE0'; // VLAN 1 stays neutral: it means "not assigned".
const PALETTE = [
  '#6DB3F2', '#F6C445', '#7ED08F', '#F2917F', '#B9A1F5', '#4FCFC2',
  '#F29BC8', '#B4CB52', '#D6A982', '#8FB8C9', '#FFA95C', '#D7E27A',
];

export function vlanColors(vlans) {
  const colors = new Map();
  let i = 0;
  for (const { id } of vlans) colors.set(id, id === 1 ? DEFAULT_VLAN : PALETTE[i++ % PALETTE.length]);
  return colors;
}

export { PALETTE, DEFAULT_VLAN };
