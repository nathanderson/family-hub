import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import design from '../../tests/fixtures/design-tokens.json';

test('tokens match the design system', () => {
  const css = readFileSync('src/web/tokens.css', 'utf8');
  const actual = Object.fromEntries(
    [...css.matchAll(/^\s*--([\w-]+):\s*(.+);$/gm)].map((match) => [match[1], match[2]]),
  );
  const styles = design.type.groups.flatMap((group) => group.styles);
  const expected = Object.fromEntries([
    ...design.color.tokens.map((token) => [token.name, token.value.dark]),
    ...[design.spacing, design.radius, design.size].flatMap((family) =>
      family.tokens.map((token) => [token.name, token.value]),
    ),
    ['font-sans', design.type.families.sans],
    ...styles.map((style) => [
      `text-${style.name}`,
      `${style.fontWeight} ${style.fontSize}/${style.lineHeight} var(--font-sans)`,
    ]),
    ['tracking-tight', styles.find((style) => style.name === 'clock')?.letterSpacing],
  ]);
  expect(actual).toEqual(expected);
});
