import { ConflictException } from '@nestjs/common';
import { ReservationStatus as S } from '../../common/enums/reservation-status.enum';
import { assertTransition } from './reservation-state-machine';

const ALLOWED: Array<[S, S]> = [
  [S.PENDING, S.CONFIRMED],
  [S.PENDING, S.CANCELLED],
  [S.PENDING, S.EXPIRED],
  [S.CONFIRMED, S.ACTIVE],
  [S.CONFIRMED, S.CANCELLED],
  [S.CONFIRMED, S.NO_SHOW],
  [S.ACTIVE, S.COMPLETED],
];

const isAllowed = (from: S, to: S) => ALLOWED.some(([f, t]) => f === from && t === to);

describe('reservation state machine', () => {
  it.each(ALLOWED)('allows %s -> %s', (from, to) => {
    expect(() => assertTransition(from, to)).not.toThrow();
  });

  const all = Object.values(S) as S[];
  const forbidden = all.flatMap((from) => all.filter((to) => !isAllowed(from, to)).map((to) => [from, to] as [S, S]));

  it.each(forbidden)('rejects %s -> %s with 409', (from, to) => {
    expect(() => assertTransition(from, to)).toThrow(ConflictException);
  });

  it.each([S.COMPLETED, S.CANCELLED, S.EXPIRED, S.NO_SHOW])('%s is a terminal state', (terminal) => {
    for (const to of all) {
      expect(() => assertTransition(terminal, to)).toThrow(ConflictException);
    }
  });

  it('does not allow cancelling an ACTIVE reservation', () => {
    expect(() => assertTransition(S.ACTIVE, S.CANCELLED)).toThrow(ConflictException);
  });
});