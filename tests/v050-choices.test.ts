import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

test('V0.5 选项名称、条件和费用分行，完整渲染双语目录', () => {
  const output = execFileSync(process.execPath, ['--import','tsx','--input-type=module'], {
    encoding: 'utf8',
    input: `
      import React from 'react';
      import { renderToStaticMarkup as render } from 'react-dom/server';
      import { GAME_EVENTS } from './src/game/events/registry.ts';
      import { DiamondChoiceButton } from './src/components/InkPrimitives.tsx';
      import assert from 'node:assert/strict';
      let count = 0;
      for (const e of GAME_EVENTS) for (const c of e.choices) for (const lang of ['zh','en']) {
        const html = render(React.createElement(DiamondChoiceButton, {
          index: 1, label: c.label[lang], costLabel: c.hint?.[lang] ?? 'Cost', subLabel: 'Condition'
        }));
        assert.ok(html.includes('ink-choice-label'));
        assert.ok(html.includes('ink-choice-cost'));
        assert.ok(html.indexOf('ink-choice-label') < html.indexOf('ink-choice-cost'));
        assert.ok(!/truncate|line-clamp|whitespace-nowrap/.test(html));
        count++;
      }
      console.log(String(count));
    `,
  });
  assert.equal(Number(output.trim()), 1120);
});
