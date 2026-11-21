import { ConflictException } from '@nestjs/common';
import { ReservationStatus as S } from '../../common/enums/reservation-status.enum';

const TRANSITIONS: Record<S, S[]> = {
  [S.PENDING]: [S.CONFIRMED, S.CANCELLED, S.EXPIRED],
  [S.CONFIRMED]: [S.ACTIVE, S.CANCELLED, S.NO_SHOW],
  [S.ACTIVE]: [S.COMPLETED],
  [S.COMPLETED]: [],
  [S.CANCELLED]: [],
  [S.EXPIRED]: [],
  [S.NO_SHOW]: [],
};

export function assertTransition(from: S, to: S): void {
  if (!TRANSITIONS[from].includes(to)) {
    throw new ConflictException(`Cannot change reservation from ${from} to ${to}`);
  }
}