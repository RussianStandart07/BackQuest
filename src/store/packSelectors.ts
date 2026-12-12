import { useMemo } from 'react';

import type { Pack, PackSummary } from '@/types';
import { sortPacks, summarizePack } from '@/utils/packSummary';

import { useGearStore } from './gearStore';
import { usePackStore } from './packStore';
import { useSettingsStore } from './settingsStore';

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

/** Every pack with its totals, in the order chosen in the settings. */
export function usePackSummaries(): { pack: Pack; summary: PackSummary }[] {
  const packs = usePackStore((state) => state.packs);
  const rows = usePackStore((state) => state.rows);
  const items = useGearStore((state) => state.items);
  const order = useSettingsStore((state) => state.settings.packOrder);
  return useMemo(
    () =>
      sortPacks(
        packs.map((pack) => ({
          pack,
          summary: summarizePack(
            rows.filter((row) => row.packId === pack.id),
            items,
          ),
        })),
        order,
      ),
    [packs, rows, items, order],
  );
}
