import { expect, it } from 'vitest';
import { modernThemeDefinition } from '../../../packages/theme/src/modern-theme';

const rgb = (hex: string) => hex.slice(1).match(/../g)!.map(pair => parseInt(pair, 16));

function luminance(channels: number[]) {
  const [r, g, b] = channels.map(value => {
    const s = value / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

it.each([0, 1])('keeps primary labels readable at rest, on hover and on press (mode %i)', mode => {
  const { tokens } = modernThemeDefinition;
  const ink = luminance(rgb(tokens['--color-on-accent'][mode]));
  const fill = rgb(tokens['--color-accent'][mode]);
  const contrast = (color: number[]) => (ink + 0.05) / (luminance(color) + 0.05);
  expect(contrast(fill)).toBeGreaterThanOrEqual(4.5);
  for (const key of ['--color-overlay-hover', '--color-overlay-pressed'] as const) {
    const overlay = tokens[key][mode].slice(5, -1).split(',').map(Number);
    const alpha = overlay[3];
    const painted = fill.map((channel, i) => Math.round(channel * (1 - alpha) + overlay[i] * alpha));
    expect(contrast(painted)).toBeGreaterThanOrEqual(4.5);
  }
});
