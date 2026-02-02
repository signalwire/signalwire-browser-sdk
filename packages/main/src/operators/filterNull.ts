import { filter } from 'rxjs';

import type { OperatorFunction } from 'rxjs';

// Usage:
// source$.pipe(filterNull());

export function filterNull<T>(): OperatorFunction<T | null | undefined, T> {
  return filter((value): value is T => value != null);
}
