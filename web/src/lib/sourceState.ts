import type { Card, SourceStatus } from './types';

export const sourceStates = {
  pending: { label: 'Ждёт ПК', mark: '' },
  processing: { label: 'Обрабатывается', mark: '↻' },
  review: { label: 'На проверку', mark: '◷' },
  done: { label: 'Разобрано', mark: '✓' },
  error: { label: 'Ошибка', mark: '!' },
} as const;

export function sourceState(status: SourceStatus, cards: readonly Pick<Card, 'status'>[]) {
  return status === 'done' && cards.some(card => card.status === 'draft') ? 'review' : status;
}

export function inQueue(status: SourceStatus) {
  return status === 'pending' || status === 'processing';
}
