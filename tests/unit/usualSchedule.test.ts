import { describe, expect, it } from 'vitest';
import type { RecurringEvent } from '../../src/domain/models';
import { buildUsualSchedule } from '../../src/domain/usualSchedule';

function rec(partial: Partial<RecurringEvent> & Pick<RecurringEvent, 'id' | 'daysOfWeek' | 'startTime'>): RecurringEvent {
  return {
    title: 'Santa Missa',
    category: 'missa',
    endTime: '23:00',
    location: 'Catedral',
    defaultPriestIds: [],
    requiresConfirmation: false,
    active: true,
    effectiveFrom: '2026-01-01',
    ...partial,
  };
}

describe('Horários de sempre', () => {
  it('agrupa dias seguidos com a mesma programação e junta horários do mesmo local', () => {
    const result = buildUsualSchedule(
      [
        rec({ id: 'a', daysOfWeek: [1, 2, 3, 4, 5, 6], startTime: '19:00' }),
        rec({ id: 'b', daysOfWeek: [0], startTime: '10:00' }),
        rec({ id: 'c', daysOfWeek: [0], startTime: '07:30' }),
      ],
      '2026-12-08'
    );
    expect(result.map((g) => g.daysLabel)).toEqual(['Segunda a sábado', 'Domingo']);
    expect(result[1]!.lines[0]).toMatchObject({ label: 'Missas', timesLabel: '7h30 e 10h' });
  });

  it('separa locais diferentes e ordena missa antes de confissão', () => {
    const [group] = buildUsualSchedule(
      [
        rec({ id: 'conf', daysOfWeek: [3], startTime: '09:00', category: 'confissao', title: 'Confissões', requiresConfirmation: true }),
        rec({ id: 'm1', daysOfWeek: [3], startTime: '19:00', location: 'Comunidade São Cristóvão' }),
        rec({ id: 'm2', daysOfWeek: [3], startTime: '07:00' }),
      ],
      '2026-12-08'
    );
    expect(group!.daysLabel).toBe('Quarta-feira');
    expect(group!.lines.map((l) => `${l.label} ${l.timesLabel} ${l.location}`)).toEqual([
      'Missa 7h Catedral',
      'Missa 19h Comunidade São Cristóvão',
      'Confissões 9h Catedral',
    ]);
    expect(group!.lines[2]!.needsConfirmation).toBe(true);
  });

  it('ignora programação desativada, encerrada ou que ainda não começou', () => {
    const result = buildUsualSchedule(
      [
        rec({ id: 'off', daysOfWeek: [1], startTime: '08:00', active: false }),
        rec({ id: 'old', daysOfWeek: [1], startTime: '09:00', effectiveUntil: '2026-12-01' }),
        rec({ id: 'future', daysOfWeek: [1], startTime: '10:00', effectiveFrom: '2027-01-01' }),
        rec({ id: 'ok', daysOfWeek: [1, 2], startTime: '19:00' }),
      ],
      '2026-12-08'
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ daysLabel: 'Segunda e terça-feira' });
    expect(result[0]!.lines[0]!.timesLabel).toBe('19h');
  });
});
