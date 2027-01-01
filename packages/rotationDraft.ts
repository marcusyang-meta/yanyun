// Match the public toRotation reader's alias priority. The Chinese keys
// are persisted data, not labels. Keep the original spelling on edit.
const aliases = [
  ['1分钟木桩轴', 'greydust', '1分钟轴', 'axis'], ['起手', 'opener'], ['循环', 'loop'],
  ['核心机制', '要点', 'keyPoints'], ['心法', 'innerSkills'], ['视频', 'videoUrl', 'video'],
];

export function rotationDraft(json: string) {
  let raw: unknown;
  try { raw = JSON.parse(json.trim() || '{}'); } catch { return null; }
  if (!raw || typeof raw !== 'object') return null;
  if (Array.isArray(raw)) {
    const keys = raw.map(row => Array.isArray(row) && row.length >= 2 ? String(row[0]) : '');
    return aliases.map(names => {
      const key = names.find(name => keys.includes(name)) ?? names[0];
      const index = keys.lastIndexOf(key);
      return {
        value: index < 0 ? '' : String(raw[index][1]),
        update(value: string) {
          const rows = raw.slice();
          if (index < 0) rows.push([key, value]);
          else rows[index] = [raw[index][0], value, ...raw[index].slice(2)];
          return JSON.stringify(rows);
        },
      };
    });
  }
  const data = raw as Record<string, unknown>;
  return aliases.map(names => {
    const key = names.find(name => data[name] != null) ?? names.find(name => /^[a-z]/.test(name))!;
    return {
      value: String(data[key] ?? ''),
      update: (value: string) => JSON.stringify({ ...data, [key]: value }),
    };
  });
}

type Column = 'Greydust' | 'Opener' | 'Loop' | 'KeyPoints' | 'InnerSkills' | 'Video';
export function rotationLabels(t: Record<`sectRot${Column}Label`, string> | Record<string, string>) {
  return [t.sectRotGreydustLabel, t.sectRotOpenerLabel, t.sectRotLoopLabel,
    t.sectRotKeyPointsLabel, t.sectRotInnerSkillsLabel, t.sectRotVideoLabel];
}
