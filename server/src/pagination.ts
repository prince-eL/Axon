import { z } from 'zod';
import { parseInput } from './validation.js';

export const PAGE_SIZE = 20;

/** Cursor pagination: fetch one extra row to know whether another page exists. */
export function pageArgs(rawCursor: unknown): {
  take: number;
  skip?: number;
  cursor?: { id: string };
} {
  const cursor = parseInput(z.uuid().optional(), rawCursor);
  if (!cursor) return { take: PAGE_SIZE + 1 };
  return { take: PAGE_SIZE + 1, cursor: { id: cursor }, skip: 1 };
}

export function toPage<Row extends { id: string }>(rows: Row[]) {
  const hasMore = rows.length > PAGE_SIZE;
  const items = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
  return { items, nextCursor: hasMore ? items[items.length - 1]!.id : null };
}
