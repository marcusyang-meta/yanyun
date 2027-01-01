type Rotation = Partial<Record<'greydust' | 'opener' | 'loop' | 'keyPoints' | 'innerSkills' | 'videoUrl', string | null>>;

// A video-only guide is useful. Blank fields are not a rotation.
export function hasRotation(rotation?: Rotation | null) {
  return !!rotation && [
    rotation.greydust, rotation.opener, rotation.loop,
    rotation.keyPoints, rotation.innerSkills, rotation.videoUrl,
  ].some(value => !!value?.trim());
}

type Targets = Partial<Record<'accuracy' | 'crit' | 'critDamage' | 'note', string | null>>;

export function guideRates(targets: Targets | null | undefined, text: {
  sectRateAccuracyLabel: string; sectRateCritLabel: string; sectRateCritDamageLabel: string;
  sectTabRatesLabel: string; sectStatsLabel: string;
} | Record<string, string>) {
  const rows = [
    { label: text.sectRateAccuracyLabel, value: targets?.accuracy?.trim() },
    { label: text.sectRateCritLabel, value: targets?.crit?.trim() },
    { label: text.sectRateCritDamageLabel, value: targets?.critDamage?.trim() },
  ];
  const available = rows.filter(row => row.value).map(row => row.label);
  const title = available.length === rows.length ? text.sectTabRatesLabel
    : available.length ? available.join(' · ') : text.sectStatsLabel;
  return { title, rows, note: targets?.note?.trim() };
}
