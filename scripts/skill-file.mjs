/** Frontmatter (single-line or folded values) and body of a SKILL.md. */
export function parseSkill(source) {
  const match = source.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return null;
  const fields = {};
  let key = null;
  for (const line of match[1].split("\n")) {
    const field = line.match(/^([a-zA-Z-]+):\s*(.*)$/);
    if (field) {
      key = field[1];
      fields[key] = /^[>|]-?$/.test(field[2]) ? "" : field[2];
    } else if (key) {
      fields[key] = `${fields[key]} ${line.trim()}`.trim();
    }
  }
  return { fields, body: match[2] };
}
