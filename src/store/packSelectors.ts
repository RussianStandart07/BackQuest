import { useMemo } from 'react';

import type { Pack, PackSummary } from '@/types';
import { summarizePack } from '@/utils/packSummary';

import { useGearStore } from './gearStore';
import { usePackStore } from './packStore';

/** The checklist and totals of one pack; current after any gear or membership change. */
export function usePackLoadout(packId: number): PackSummary {
  const rows = usePackStore((state) => state.rows);
  const items = useGearStore((state) => state.items);
  return useMemo(
    () =>
      summarizePack(
        rows.filter((row) => row.packId === packId),
        items,
      ),
    [rows, items, packId],
  );
}

/** Every pack with its totals, in the order of the store (oldest first). */
export function usePackSummaries(): { pack: Pack; summary: PackSummary }[] {
  const packs = usePackStore((state) => state.packs);
  const rows = usePackStore((state) => state.rows);
  const items = useGearStore((state) => state.items);
  return useMemo(
    () =>
      packs.map((pack) => ({
        pack,
        summary: summarizePack(
          rows.filter((row) => row.packId === pack.id),
          items,
        ),
      })),
    [packs, rows, items],
  );
}
