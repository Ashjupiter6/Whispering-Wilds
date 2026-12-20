import { memo } from 'react';
import { previewChoice } from '../game/actionPreviews.ts';
import { getVisibleEventChoices } from '../game/events/conditions.ts';
import type { GameEvent, GameState, Language, WorldHistory } from '../game/types.ts';
import { DiamondChoiceButton } from './InkPrimitives.tsx';

interface EventChoicesProps {
  currentEvent: GameEvent;
  state: GameState;
  world: WorldHistory;
  lang: Language;
  freezeActions: boolean;
  handleChoiceSelect: (choiceId: string) => void;
}

export const EventChoices = memo(function EventChoices({
  currentEvent, state, world, lang, freezeActions, handleChoiceSelect,
}: EventChoicesProps) {
  const choices = getVisibleEventChoices(currentEvent, state, world).map(entry => ({
    ...entry,
    ...previewChoice(state, world, currentEvent, entry.choice),
  }));
  const firstFeaturedIdx = choices.findIndex(
    ({ unmet, availability }) => !availability.disabledReason && !unmet
  );
  return choices.map(
    ({ choice, displayIndex, availability: av, unmet, delta }, idx) => {
      const disabled = freezeActions || Boolean(av.disabledReason);
      const pickedBefore = state.multiEventPickedChoiceIds.includes(choice.id);
      const hint = choice.hint?.[lang];
      const zh = lang === 'zh';
      const change = delta === null ? '' : `${delta > 0 ? '+' : ''}${delta}`;
      const spend = change && (zh ? `体力 ${change}` : `${change} Stamina`);
      // Preserve narrative hints. Suppress only a separate, redundant base fee.
      const detail = hint?.split(' · ').filter(part =>
        !spend || (part !== `消耗 ${choice.staminaCost} 体力` &&
          part !== `-${choice.staminaCost} Stamina`)
      ).join(' · ');
      const base = spend && delta !== -(choice.staminaCost ?? 0) &&
        detail && /体力|stamina/i.test(detail);
      const costLabel = av.disabledReason ? undefined : [
        spend,
        base ? (zh ? '基础说明：' : 'Base hint: ') + detail : detail,
      ].filter(Boolean).join(' · ');
      const subLabel = av.disabledReason?.[lang] ?? (unmet
        ? zh ? '条件未达标，尝试会推进回合且无法达成此结局'
          : 'Requirements unmet. Trying spends a turn without reaching this ending.'
        : pickedBefore ? (zh ? '✓ 已探查过' : '✓ Done') : undefined);
      return (
        <DiamondChoiceButton
          key={choice.id}
          index={displayIndex}
          label={choice.label[lang]}
          costLabel={costLabel}
          subLabel={subLabel}
          disabled={disabled}
          featured={idx === firstFeaturedIdx && !disabled && !unmet && !state.statuses.randomizeNextChoice}
          onClick={() => void handleChoiceSelect(choice.id)}
        />
      );
    }
  );
});
