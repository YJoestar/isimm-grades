import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles/tokens.css', 'utf8');

function tokensForBlock(block: string): Record<string, string> {
  const section = css.split(block)[1]?.split('}')[0] ?? '';
  return Object.fromEntries(
    [...section.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6});/g)].map((m) => [m[1], m[2]]),
  );
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const linear = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const light = tokensForBlock(':root,\n[data-theme=\'light\']');
const dark = tokensForBlock('[data-theme=\'dark\']');

describe('design tokens (docs/VISUAL_IDENTITY.md)', () => {
  it('matches the approved palette', () => {
    expect(light['color-canvas']).toBe('#f4f6f7');
    expect(light['color-brand']).toBe('#245f88');
    expect(light['color-accent']).toBe('#d47a43');
    expect(dark['color-canvas']).toBe('#0f1923');
    expect(dark['color-brand']).toBe('#78acce');
  });

  it('meets WCAG AA contrast for core text and primary actions', () => {
    const pairs: Array<[string, string, string, number]> = [
      ['light', light['color-ink'], light['color-canvas'], 4.5],
      ['light', light['color-ink-muted'], light['color-canvas'], 4.5],
      ['light', light['color-ink-muted'], light['color-surface'], 4.5],
      ['light', light['color-on-brand'], light['color-brand'], 4.5],
      ['light', light['color-brand'], light['color-brand-soft'], 4.5],
      ['light', light['color-accent-ink'], light['color-accent-soft'], 4.5],
      ['dark', dark['color-ink'], dark['color-canvas'], 4.5],
      ['dark', dark['color-ink-muted'], dark['color-canvas'], 4.5],
      ['dark', dark['color-on-brand'], dark['color-brand'], 4.5],
      ['dark', dark['color-brand'], dark['color-brand-soft'], 4.5],
      ['dark', dark['color-accent-ink'], dark['color-accent-soft'], 4.5],
    ];
    for (const [theme, fg, bg, min] of pairs) {
      expect(contrast(fg, bg), `${theme} ${fg} on ${bg}`).toBeGreaterThanOrEqual(min);
    }
  });
});
