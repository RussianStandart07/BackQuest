# DESIGN.md – BackQuest

> **Status:** Revised for the multi-agent `/implement` workflow.
> **Source of truth for requirements:** `./SPEC.md` (repository root).
> **This file:** `./DESIGN.md` (repository root). Neither file may be modified by any `/implement` step.

---

## 0. Document Control & Workflow Contract

| Item | Value |
|---|---|
| Spec path | `./SPEC.md` |
| Design path | `./DESIGN.md` |
| Invocation | `/implement DESIGN.md <step>` where `<step>` ∈ `1…12` |
| Step granularity | One numbered step in §7 = exactly one `/implement` run = one reviewable `git diff` |
| Project root | The repository root *is* the Expo project root (`./package.json`, `./App.tsx`, `./src/…`). There is **no** `docs/` folder. |
| Immutable files | `SPEC.md`, `DESIGN.md` (no step may touch them) |
| Gating commands | `npx tsc --noEmit` and `npm test` (see §8). Both must exit 0 before a step is reported complete. |

**Diff-scope rule.** Each step in §7 lists an explicit **Allowed files** set. The `verifier` compares `git diff --name-only` (including untracked files) against that set. Any file outside it is a verification failure. `package.json` and `package-lock.json` are allowed only for the dependencies the step lists.

---

## 1. Goal and Scope

### 1.1 Goal
Build an **offline-first Android MVP** of BackQuest (React Native + Expo SDK, TypeScript) that combines precise backpacking gear-weight management with gamified trail sidequests and a local photo journal (SPEC §3 Initiative).

### 1.2 In scope (maps 1:1 to SPEC §3)
| Epic | Stories | Summary |
|---|---|---|
| Epic 1 – Gear Locker | US 1.1, 1.2, 1.3 | Gear CRUD (with optional brand, notes, photo), weight totals by classification and category |
| Epic 2 – My Packs | US 2.1, 2.2, 2.3 | Multiple packs: create, view, edit, switch, delete; select gear per pack; check off with live Packed vs Planned weight |
| Epic 3 – Sidequests & Journal | US 3.1, 3.2, 3.3 | Random quest generator with reroll, photo completion with date/time and optional GPS, chronological photo journal |
| Polish (Step 12) | US 2.5, 2.6, 2.7, 3.6, 3.7 | Custom sidequests, pack duplicate / uncheck all / notes, progress summary, app icon and splash |
| Settings (Step 10) | US 4.1 | Settings screen and display preferences |
| Backup (Step 11) | US 4.2, 4.3 | Full backup and restore with photos |
| Usability (Step 7) | US 1.4, 2.4, 3.4, 3.5 | Search and filters on all three lists, category colors, add/edit/delete journal entries |

### 1.3 Constraints carried from SPEC §4
Android only (Expo Go / emulator) · TypeScript strict · English UI and code · metric storage and input (g / kg), display units selectable from Step 10 · **100% of core features work with no network**.

### 1.4 Out of scope (SPEC §5)
Accounts and cloud sync · maps and navigation · social sharing (including the reference app's "Find Gear" / "Find Packs") · budgets and spending history (an optional item price is added in Step 9). Also not built in v1: a quest-history screen, nested containers ("can hold other items"), a "gear type" field, and item quantities (a gear item is in a pack at most once).

### 1.5 Resolved decisions inherited from SPEC §6
1. Quests come from a bundled JSON pool of ≥ 20 entries: the 35 Carpathian backpacking sidequests in §4.6.
2. GPS denied means the entry is saved without coordinates and the user is never blocked.
3. Photos are copied into the app's persistent document directory.

---

## 2. Tech Stack & Dependencies

### 2.1 Stack
| Concern | Choice |
|---|---|
| Framework | React Native + Expo (the SDK version that the installed Expo Go for Android supports; pinned by the scaffold in Step 1) |
| Language | TypeScript, `strict: true` |
| Local DB | `expo-sqlite` using the **modern async API** |
| Files | `expo-file-system` using the **modern `File` / `Directory` / `Paths` API** |
| Camera and gallery | `expo-image-picker` |
| Location | `expo-location` (foreground only) |
| Navigation | `@react-navigation/native`, `bottom-tabs`, `native-stack` |
| UI state | `zustand` |
| Tests | `jest` + `jest-expo` preset |
| DB test harness | `better-sqlite3` (dev only), wrapped by an in-memory adapter (see §8.3) |

All Expo-managed packages are installed with `npx expo install <pkg>` so versions match the SDK. Dev packages use `npx expo install <pkg> -- --save-dev`.

### 2.2 Dependencies
All runtime and dev dependencies used by Steps 1–6 are **already installed** (commit `99a662a`): `expo-sqlite`, `expo-splash-screen`, `expo-file-system`, `expo-image-picker`, `expo-location`, `expo-font`, `@expo/vector-icons`, `@react-navigation/{native,bottom-tabs,native-stack}`, `react-native-screens`, `react-native-safe-area-context`, `zustand`, `jest`, `jest-expo`, `better-sqlite3` and their types. **Steps 2 to 6 add no package.** Step 7 adds two dev dependencies for component tests, `@testing-library/react-native` and its peer `test-renderer`.

`ts-jest` is installed but unused; tests run with the `jest-expo` preset. `@expo/vector-icons` is slated for deprecation by Expo but is supported in the pinned SDK and is used for all icons in v1.

### 2.3 Expo SDK API compliance rules (checked by `npm test`)
Only current, non-deprecated APIs are allowed. These rules are enforced mechanically by `src/__tests__/noDeprecatedApis.test.ts` (created in Step 1), which scans `App.tsx` and `src/**` (excluding that test file).

| Area | Required (modern) | Forbidden (legacy, test fails if found) |
|---|---|---|
| `expo-sqlite` | `openDatabaseAsync`, `db.execAsync`, `runAsync`, `getFirstAsync`, `getAllAsync`, `withTransactionAsync` | `openDatabase(` (legacy WebSQL-style API) |
| `expo-file-system` | `import { File, Directory, Paths } from 'expo-file-system'`; `Paths.document`; `new Directory(...).create({ idempotent: true, intermediates: true })`; `file.copy(dest)`; `file.delete()`; `file.exists`; `file.size`; `file.uri` | `expo-file-system/legacy`, `documentDirectory`, `cacheDirectory`, `copyAsync`, `makeDirectoryAsync`, `getInfoAsync`, `deleteAsync`, `readAsStringAsync` |
| `expo-image-picker` | `mediaTypes: ['images']`; `launchCameraAsync`; `launchImageLibraryAsync`; `requestCameraPermissionsAsync`; `getPendingResultAsync` | `MediaTypeOptions` |
| `expo-location` | `requestForegroundPermissionsAsync`, `getLastKnownPositionAsync`, `getCurrentPositionAsync` | background location APIs |

`useSQLiteContext` and `SQLiteProvider` are deliberately **not** used. The Zustand stores live outside the React tree, so the app uses one module-level connection from `openDatabaseAsync` (see §6.1).

---

## 3. Affected Files & Directory Structure

Legend: the number in brackets is the step that **creates** the file. `(+n)` means step *n* **modifies** it.

```
./                                      # repository root = Expo project root
├── SPEC.md                             # immutable input
├── DESIGN.md                           # immutable input
├── references/                         # git-ignored local screenshots (visual reference only, never imported)
├── package.json / package-lock.json    # [1]
├── app.json                            # [1] (+3 +6) – plugins/permissions added only in the step that needs them
├── babel.config.js · tsconfig.json · index.ts · assets/   # [1]
├── App.tsx                             # [1] (+2)
└── src/
    ├── types/
    │   ├── gear.ts                     # [1] (+2)
    │   ├── trip.ts                     # [1] (deleted in 2, replaced by pack.ts)
    │   ├── pack.ts                     # [2]
    │   ├── sidequest.ts · journal.ts · weight.ts   # [1]
    │   ├── navigation.ts               # [2]
    │   └── index.ts                    # [1] (+2)
    ├── constants/
    │   ├── gear.ts                     # [1] (+2)
    │   └── limits.ts                   # [1] (+2)
    ├── utils/
    │   ├── weight.ts                   # [1] (+3)
    │   ├── validation.ts               # [1] (+2)
    │   ├── date.ts                     # [1]
    │   ├── packSummary.ts              # [4]
    │   └── questPicker.ts              # [5]
    ├── data/sidequests.{json,ts}       # [5]
    ├── storage/                        # ONLY place that touches SQLite / the file system
    │   ├── types.ts                    # [2]  Db interface
    │   ├── database.ts                 # [2]  openDatabaseAsync singleton + PRAGMAs + migrate
    │   ├── migrations.ts               # [2]  schema v1 (ALL tables)
    │   ├── gearRepository.ts           # [3]
    │   ├── photoStorage.ts             # [3]  gear and journal photos
    │   ├── packRepository.ts           # [4]
    │   ├── questRepository.ts          # [5]
    │   └── journalRepository.ts        # [6]
    ├── store/
    │   ├── bootstrap.ts                # [2] (+3 +4 +5 +6)  hydrateAll()
    │   ├── gearStore.ts                # [3] (+4)
    │   ├── packStore.ts                # [4]
    │   ├── packSelectors.ts            # [4]  usePackLoadout(), usePackSummaries()
    │   ├── questStore.ts               # [5]
    │   └── journalStore.ts             # [6]
    ├── services/
    │   ├── imageService.ts             # [3]
    │   ├── locationService.ts          # [6]
    │   └── completeQuestService.ts     # [6]
    ├── navigation/
    │   ├── RootNavigator.tsx           # [2] (+3 +4 +6)
    │   ├── TabNavigator.tsx            # [2]
    │   ├── FloatingTabBar.tsx          # [2]
    │   └── QuickAddMenu.tsx            # [2] (+3 +4)
    ├── screens/
    │   ├── packs/PacksListScreen.tsx   # [2] placeholder (+4)
    │   ├── packs/{PackDetail,PackForm,SelectGear}Screen.tsx   # [4]
    │   ├── gear/GearLockerScreen.tsx   # [2] placeholder (+3)
    │   ├── gear/GearFormScreen.tsx     # [3]
    │   ├── quests/SidequestsScreen.tsx # [2] placeholder (+5 +6)
    │   ├── quests/CompleteQuestScreen.tsx # [6]
    │   ├── journal/JournalScreen.tsx   # [2] placeholder (+6)
    │   └── journal/JournalDetailScreen.tsx # [6]
    ├── components/
    │   ├── common/                     # [2] Screen, ErrorState, PillHeader · [3] Button, TextField, OptionPicker, EmptyState, ConfirmDialog, SectionHeader
    │   ├── gear/                       # [3] GearListItem, CategorySummaryCard, WeightSummaryCard, CategoryBreakdownList, PhotoPickerHeader
    │   ├── packs/                      # [4] PackCard, CategoryBar, ChecklistRow, PackProgressBar
    │   ├── quests/                     # [5] QuestCard
    │   └── journal/                    # [6] JournalCard
    ├── theme/                          # [2] colors.ts, spacing.ts, typography.ts
    └── __tests__/
        ├── helpers/testDb.ts           # [2]
        ├── noDeprecatedApis.test.ts    # [1]
        ├── utils/                      # weight [1] (+3), validation [1] (+2), date [1], packSummary [4], questPicker [5]
        ├── storage/                    # migrations [2], gearRepository [3], photoStorage [3], packRepository [4], questRepository [5], journalRepository [6]
        ├── store/                      # gearStore [3], packStore [4], questStore [5], journalStore [6]
        ├── data/sidequestsData.test.ts # [5]
        └── services/                   # locationService [6], completeQuestService [6]
```

**Dependency rule.** `screens → components, store, services, utils` · `store → storage, utils` · `services → storage, expo-*` · `storage → types` · `utils → types`. `screens`, `components`, `store` and `services` may also read the static catalog in `data/`. Screens never import from `storage/`.

---

## 4. Data Model

### 4.1 Conventions
- Weights are **integer grams** (kg is derived for display only).
- Timestamps are ISO-8601 UTC strings.
- User-data IDs are SQLite `INTEGER PRIMARY KEY AUTOINCREMENT` (TS type `number`). Quest IDs are stable strings (`"q-001"`).
- Enum values come from `as const` arrays, so TS unions and SQL `CHECK` lists cannot drift.

### 4.2 TypeScript interfaces (exact)

> This section describes the **target** model. Step 1 shipped an earlier version (`Trip`, and a `GearItem` without brand, notes or photo). **Step 2 updates those files on purpose**; see Step 2.

```ts
// src/constants/gear.ts
export const GEAR_CATEGORIES = [
  'Shelter', 'Sleep System', 'Cooking', 'Clothing', 'Electronics', 'Backpack', 'Other',   // 'Backpack' added in Step 8
] as const;
export const WEIGHT_CLASSES = ['Base Weight', 'Consumable', 'Worn'] as const;
export const WEIGHT_UNITS = ['g', 'kg'] as const;   // input unit only; storage is always grams
```

```ts
// src/constants/limits.ts
export const MAX_NAME_LENGTH = 80;          // gear and pack names
export const MAX_BRAND_LENGTH = 60;
export const MAX_DESCRIPTION_LENGTH = 120;  // pack subtitle
export const MAX_WEIGHT_GRAMS = 100_000;    // 100 kg sanity cap
export const MAX_NOTE_LENGTH = 500;         // gear and journal notes
export const MAX_PRICE = 1_000_000;         // EUR (Step 9)
export const PHOTO_QUALITY = 0.7;
export const LOCATION_TIMEOUT_MS = 5_000;
export const LOCATION_MAX_AGE_MS = 120_000;  // older stored positions are ignored
```

```ts
// src/types/gear.ts
import { GEAR_CATEGORIES, WEIGHT_CLASSES, WEIGHT_UNITS } from '@/constants/gear';

export type GearCategory = (typeof GEAR_CATEGORIES)[number];
export type WeightClass = (typeof WEIGHT_CLASSES)[number];
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

export interface GearItem {
  id: number;
  name: string;               // trimmed, 1..MAX_NAME_LENGTH
  brand: string | null;       // trimmed, ≤ MAX_BRAND_LENGTH; empty → null
  category: GearCategory;
  weightGrams: number;        // integer, 1..MAX_WEIGHT_GRAMS
  weightClass: WeightClass;
  notes: string | null;       // trimmed, ≤ MAX_NOTE_LENGTH; empty → null
  photoPath: string | null;   // RELATIVE to Paths.document, e.g. "gear/1752485531000-a3f9.jpg"
  price: number | null;       // EUR, 0..MAX_PRICE, at most 2 decimals (Step 9)
  createdAt: string;          // ISO UTC
  updatedAt: string;          // ISO UTC
}

export type GearInput = Pick<
  GearItem,
  'name' | 'brand' | 'category' | 'weightGrams' | 'weightClass' | 'notes' | 'photoPath' | 'price'
>;

export interface GearFormValues {          // raw form state (weight is text)
  name: string;
  brand: string;
  category: GearCategory;
  weightText: string;
  weightUnit: WeightUnit;
  priceText: string;                       // empty = no price (Step 9)
  weightClass: WeightClass;
  notes: string;
  photoPath: string | null;                // currently stored photo (a newly picked URI is separate state)
}
export type GearFormErrors = Partial<Record<'name' | 'brand' | 'weight' | 'notes' | 'price', string>>;
export type GearValidationResult =
  | { ok: true; value: GearInput }
  | { ok: false; errors: GearFormErrors };
```

```ts
// src/types/weight.ts
import type { GearCategory, WeightClass } from './gear';

export interface WeightSummary {
  base: number;               // grams, Base Weight items
  consumable: number;         // grams
  worn: number;               // grams
  total: number;              // grams, base + consumable + worn
  byCategory: Record<GearCategory, Record<WeightClass, number>>;   // every key present, 0 default
}
```

```ts
// src/types/pack.ts   (replaces src/types/trip.ts)
import type { GearCategory, GearItem } from './gear';

export interface Pack {
  id: number;
  name: string;               // trimmed, 1..MAX_NAME_LENGTH
  description: string | null; // optional subtitle, ≤ MAX_DESCRIPTION_LENGTH
  createdAt: string;
  updatedAt: string;
}
export type PackInput = Pick<Pack, 'name' | 'description'>;

/** Membership of a gear item in a pack. Weight is NOT stored here. */
export interface PackItem {
  id: number;
  packId: number;             // FK → packs.id ON DELETE CASCADE
  gearItemId: number;         // FK → gear_items.id ON DELETE CASCADE
  isPacked: boolean;
  addedAt: string;
}

/** Join view model (never persisted). */
export interface PackLoadoutRow extends PackItem {
  gear: GearItem;
}

export interface CategorySegment {
  category: GearCategory;          // Step 4 shipped '| null' for a combined rest; removed in Step 7
  grams: number;
}

export interface PriceTotal { total: number; pricedCount: number }   // Step 9

export interface PackSummary {
  rows: PackLoadoutRow[];     // orphan rows (no matching gear) excluded
  totalCount: number;
  packedCount: number;
  plannedGrams: number;       // Σ gear.weightGrams over rows
  packedGrams: number;        // Σ gear.weightGrams over rows where isPacked
  baseGrams: number;          // Σ over rows with weightClass 'Base Weight'
  value: PriceTotal;          // Σ price over rows (Step 9)
  segments: CategorySegment[];// one per category with weight, heaviest first; no zero entries (Step 7)
}
```

```ts
// src/types/sidequest.ts
export type QuestDifficulty = 'Easy' | 'Medium' | 'Hard';
export type QuestTheme =
  | 'Nature' | 'Photography' | 'Mindfulness' | 'Fitness' | 'Exploration' | 'Camp Life';

export type QuestRegion = 'Western & Central' | 'Eastern & Southern' | 'Higher Ranges';

/** Static entry bundled in src/data/sidequests.json. Never written to SQLite. */
export interface Sidequest {
  id: string;                 // "q-001" … "q-035", unique
  title: string;
  description: string;
  theme: QuestTheme;
  difficulty: QuestDifficulty;
  place: string;              // destination, Slovak proper name with diacritics
  mountainRange: string;      // e.g. "Malé Karpaty"
  region: QuestRegion;
  elevationM: number;         // metres above sea level, integer
  distanceKm: number;         // approximate total walking distance
  days: number;               // 1..3; nights = days - 1
  note: string | null;        // access, protection or safety note
}

/** The single accepted quest (persisted). */
export interface ActiveQuest {
  sidequestId: string;
  acceptedAt: string;         // ISO UTC
}
```

```ts
// src/types/journal.ts   (shape after Step 7; Step 6 shipped questTitle, a required sidequestId and photo)
export interface JournalEntry {
  id: number;
  sidequestId: string | null; // null = standalone entry
  title: string;              // trimmed, 1..MAX_NAME_LENGTH; starts as the quest title
  questDescription: string | null;  // snapshot of the linked quest
  mountainRange: string | null;     // standalone entries only; linked entries use the quest's range
  packId: number | null;      // FK → packs.id ON DELETE SET NULL
  photoPath: string | null;   // RELATIVE to Paths.document, e.g. "journal/1752485531000-a3f9.jpg"
  completedAt: string;        // ISO UTC
  latitude: number | null;
  longitude: number | null;   // null together with latitude
  note: string | null;        // ≤ MAX_NOTE_LENGTH
}
export type JournalEntryInput = Omit<JournalEntry, 'id'>;
export interface Coords { latitude: number; longitude: number }
```

```ts
// src/types/navigation.ts
export type RootStackParamList = {
  Tabs: undefined;
  GearForm: { mode: 'create' } | { mode: 'edit'; gearId: number };
  PackForm: { mode: 'create' } | { mode: 'edit'; packId: number };
  PackDetail: { packId: number };
  SelectGear: { packId: number };
  CompleteQuest: { sidequestId: string };
  JournalDetail: { entryId: number };
  JournalForm: { mode: 'create' } | { mode: 'edit'; entryId: number };   // added in Step 7
};
export type TabParamList = {
  MyPacks: undefined; GearLocker: undefined; Sidequests: undefined; Journal: undefined;
};
```

```ts
// src/storage/types.ts  – minimal DB surface; expo-sqlite's SQLiteDatabase and the test adapter both satisfy it
export type SqlParam = string | number | null;
export interface RunResult { lastInsertRowId: number; changes: number }
export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...params: SqlParam[]): Promise<RunResult>;
  getFirstAsync<T>(sql: string, ...params: SqlParam[]): Promise<T | null>;
  getAllAsync<T>(sql: string, ...params: SqlParam[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
```

### 4.3 SQLite schema – migration v1 (all tables, created in Step 2)

Database file: `backquest.db`. Versioning uses `PRAGMA user_version` (0 → 1). Steps 3 to 6 add no migrations. Step 7 adds migration 2 (§4.3.1).

```sql
-- per-connection (executed in database.ts right after openDatabaseAsync)
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- migration 1
CREATE TABLE gear_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  brand         TEXT,
  category      TEXT    NOT NULL CHECK (category IN
                  ('Shelter','Sleep System','Cooking','Clothing','Electronics','Other')),
  weight_grams  INTEGER NOT NULL CHECK (weight_grams > 0),
  weight_class  TEXT    NOT NULL CHECK (weight_class IN ('Base Weight','Consumable','Worn')),
  notes         TEXT,
  photo_path    TEXT,
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL
);

CREATE TABLE packs (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  name         TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  description  TEXT,
  created_at   TEXT    NOT NULL,
  updated_at   TEXT    NOT NULL
);

CREATE TABLE pack_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  pack_id       INTEGER NOT NULL REFERENCES packs(id)      ON DELETE CASCADE,
  gear_item_id  INTEGER NOT NULL REFERENCES gear_items(id) ON DELETE CASCADE,
  is_packed     INTEGER NOT NULL DEFAULT 0 CHECK (is_packed IN (0,1)),
  added_at      TEXT    NOT NULL,
  UNIQUE (pack_id, gear_item_id)
);
CREATE INDEX idx_pack_items_pack ON pack_items(pack_id);

CREATE TABLE active_quest (                    -- at most one row
  id           INTEGER PRIMARY KEY CHECK (id = 1),
  sidequest_id TEXT    NOT NULL,
  accepted_at  TEXT    NOT NULL
);

CREATE TABLE journal_entries (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  sidequest_id       TEXT    NOT NULL,
  quest_title        TEXT    NOT NULL,
  quest_description  TEXT    NOT NULL,
  photo_path         TEXT    NOT NULL,
  completed_at       TEXT    NOT NULL,
  latitude           REAL,
  longitude          REAL,
  note               TEXT,
  CHECK ((latitude IS NULL) = (longitude IS NULL))
);
CREATE INDEX idx_journal_completed_at ON journal_entries(completed_at DESC);
```

There is **no seed data**: a fresh install has no packs and shows an empty state.

#### 4.3.1 Migration 2 (Step 7): flexible journal entries
`user_version` 1 → 2, in one transaction. SQLite cannot drop `NOT NULL`, so the table is rebuilt. **Existing entries must survive unchanged**: phones may already hold data.

```sql
CREATE TABLE journal_entries_v2 (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  sidequest_id       TEXT,
  title              TEXT    NOT NULL CHECK (length(trim(title)) > 0),
  quest_description  TEXT,
  mountain_range     TEXT,
  pack_id            INTEGER REFERENCES packs(id) ON DELETE SET NULL,
  photo_path         TEXT,
  completed_at       TEXT    NOT NULL,
  latitude           REAL,
  longitude          REAL,
  note               TEXT,
  CHECK ((latitude IS NULL) = (longitude IS NULL))
);
INSERT INTO journal_entries_v2
  (id, sidequest_id, title, quest_description, photo_path, completed_at, latitude, longitude, note)
  SELECT id, sidequest_id, quest_title, quest_description, photo_path, completed_at,
         latitude, longitude, note
  FROM journal_entries;
DROP TABLE journal_entries;
ALTER TABLE journal_entries_v2 RENAME TO journal_entries;
CREATE INDEX idx_journal_completed_at ON journal_entries(completed_at DESC);
```

`migrate` applies each missing version in order, so a fresh install runs 1 then 2.

#### 4.3.2 Migration 3 (Step 8): the `Backpack` category
`user_version` 2 → 3. The category `CHECK` can only change by rebuilding `gear_items`.

> **Data-loss trap.** `pack_items.gear_item_id` references `gear_items` with `ON DELETE CASCADE`. With foreign keys on, `DROP TABLE gear_items` deletes every row first and so **empties all packs**. `PRAGMA foreign_keys` cannot be changed inside a transaction.

For this migration `migrate` therefore: (1) runs `PRAGMA foreign_keys = OFF` before the transaction; (2) inside it runs the SQL below, then `PRAGMA foreign_key_check`, and throws if that returns any row; then sets `user_version`; (3) runs `PRAGMA foreign_keys = ON` in a `finally`.

```sql
CREATE TABLE gear_items_v3 (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  brand         TEXT,
  category      TEXT    NOT NULL CHECK (category IN
                  ('Shelter','Sleep System','Cooking','Clothing','Electronics','Backpack','Other')),
  weight_grams  INTEGER NOT NULL CHECK (weight_grams > 0),
  weight_class  TEXT    NOT NULL CHECK (weight_class IN ('Base Weight','Consumable','Worn')),
  notes         TEXT,
  photo_path    TEXT,
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL
);
INSERT INTO gear_items_v3
  SELECT id, name, brand, category, weight_grams, weight_class, notes, photo_path,
         created_at, updated_at
  FROM gear_items;
-- keep the AUTOINCREMENT high-water mark, so ids of deleted gear are not reused
DELETE FROM sqlite_sequence WHERE name = 'gear_items_v3';
INSERT INTO sqlite_sequence (name, seq)
  SELECT 'gear_items_v3', seq FROM sqlite_sequence WHERE name = 'gear_items';
DROP TABLE gear_items;
ALTER TABLE gear_items_v3 RENAME TO gear_items;
```

#### 4.3.3 Migration 4 (Step 9): gear price
`user_version` 3 → 4, in one transaction. Adding a column needs no table rebuild, so no row in any table is touched and foreign keys stay on.

```sql
ALTER TABLE gear_items ADD COLUMN price REAL CHECK (price IS NULL OR price >= 0);
```

#### 4.3.4 Migration 5 (Step 10): settings
`user_version` 4 → 5. No existing table changes.

```sql
CREATE TABLE settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL          -- JSON
);
```

A missing row, or a value that does not parse or is not allowed, means the default. Unknown keys are ignored.

```ts
// types/settings.ts
export interface Settings {
  darkMode: boolean;            // false
  groupByCategory: boolean;     // false
  pinSummary: boolean;          // false
  weightFormat: 'metric' | 'grams' | 'imperial';                 // 'metric'
  packOrder: 'alphabetical' | 'heaviest' | 'lightest' | 'newest'; // 'newest'
  gearView: 'standard' | 'compact';                              // 'standard'
  packingMode: 'checklist' | 'edit';                             // 'checklist'
  currency: 'EUR' | 'USD' | 'GBP' | 'CZK';                       // 'EUR'
  defaultCategories: GearCategory[];                             // all 7; never empty
}
```

#### 4.3.5 Migration 6 (Step 12): pack notes and custom sidequests
`user_version` 5 → 6. No existing row is rewritten.

```sql
ALTER TABLE packs ADD COLUMN notes TEXT;
CREATE TABLE custom_sidequests (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  title           TEXT    NOT NULL CHECK (length(trim(title)) > 0),
  description     TEXT    NOT NULL CHECK (length(trim(description)) > 0),
  mountain_range  TEXT    NOT NULL CHECK (length(trim(mountain_range)) > 0),
  region          TEXT    NOT NULL CHECK (region IN
                    ('Western & Central','Eastern & Southern','Higher Ranges')),
  elevation_m     INTEGER NOT NULL CHECK (elevation_m BETWEEN 1 AND 9000),
  distance_km     REAL    NOT NULL CHECK (distance_km > 0 AND distance_km <= 1000),
  days            INTEGER NOT NULL CHECK (days BETWEEN 1 AND 30),
  difficulty      TEXT    NOT NULL CHECK (difficulty IN ('Easy','Medium','Hard')),
  created_at      TEXT    NOT NULL,
  updated_at      TEXT    NOT NULL,
  deleted_at      TEXT                       -- set = hidden, still resolved for past entries
);
```

Every row of this table is a custom quest, so it needs no `is_custom` column; in code a custom quest has `custom: true`. The bundled quests stay in JSON and have no write path, which is what protects them.

### 4.4 Schema rationale
- `pack_items` stores **no weight**. Weights are joined from `gear_items` at read time, so edits propagate to every pack automatically (US 1.3).
- `ON DELETE CASCADE` removes deleted gear from all packs, and a deleted pack's rows, atomically. Deleting a pack never deletes gear.
- `UNIQUE(pack_id, gear_item_id)` prevents duplicate rows. `is_packed` is per pack.
- Journal rows snapshot the quest title and description, so a later change to the bundled pool cannot rewrite history.
- Photo paths are relative to `Paths.document`, because absolute URIs can change between installs or restores.

### 4.5 File storage layout
```
<Paths.document>/gear/<Date.now()>-<4 hex>.<ext>       # ext from the picked asset, default "jpg"
<Paths.document>/journal/<Date.now()>-<4 hex>.<ext>
```

### 4.6 Sidequest catalog (content of `data/sidequests.json`)
35 entries: 15 Western & Central, 9 Eastern & Southern (24 lower and mid-elevation), 11 higher ranges. Transcribe the table exactly, mapping columns to §4.2 fields (`—` is `null`). Do not add, drop or "correct" rows.

**Difficulty:** *Easy* is an easy overnighter on marked paths; *Medium* is a long or steep trip of 2–3 days; *Hard* is a multi-day ridge traverse, a high or exposed summit, or a remote route.

**Data confidence:** elevations were checked against web sources (mostly Slovak Wikipedia), rounded to whole metres. The values for Suchá Belá, Zádielska tiesňava and Skalka are weaker (not confirmed, or a single non-official source). **Distances and durations are planning estimates, not surveyed routes**, and notes are general cautions rather than a statement of current rules. The UI must present distance as approximate (`≈`).

| ID | Region | Place | Range | Elev. (m) | Dist. (km) | Days | Difficulty | Theme | Title | Challenge (description) | Note |
|---|---|---|---|---|---|---|---|---|---|---|---|
| q-001 | Western & Central | Záruby | Malé Karpaty | 767 | 22 | 2 | Easy | Camp Life | Ridge Supper | Walk the ridge over the highest point of the Little Carpathians and cook a full hot meal on your overnight. | — |
| q-002 | Western & Central | Vápenná | Malé Karpaty | 752 | 18 | 2 | Easy | Photography | Limestone Lookout | Photograph the view from the Vápenná lookout tower in the best light of the day. | — |
| q-003 | Western & Central | Veľká Javorina | Biele Karpaty | 970 | 24 | 2 | Easy | Exploration | Border Meadows | Find a border marker on the Slovak–Czech ridge and record what you can see into each country. | — |
| q-004 | Western & Central | Vršatec (Chmeľová) | Biele Karpaty | 925 | 20 | 2 | Medium | Photography | Cliffs of Vršatec | Frame the Vršatec cliffs and castle ruin with something from the foreground. | — |
| q-005 | Western & Central | Inovec | Považský Inovec | 1042 | 26 | 2 | Medium | Fitness | Two-Day Inovec | Reach the summit of Inovec with your full pack and note your climbing time. | — |
| q-006 | Western & Central | Tematín | Považský Inovec | 564 | 16 | 2 | Easy | Mindfulness | Castle Silence | Sit for ten quiet minutes near the Tematín ruin and list five sounds. | — |
| q-007 | Western & Central | Strážov | Strážovské vrchy | 1213 | 24 | 2 | Medium | Nature | Highest of Strážov | On the way to Strážov, find three different wildflowers, leaves or mosses without picking them. | — |
| q-008 | Western & Central | Vápeč | Strážovské vrchy | 956 | 14 | 2 | Easy | Photography | Vápeč Evening | Capture the evening light on the hills from Vápeč. | — |
| q-009 | Western & Central | Veľký Javorník | Javorníky | 1071 | 40 | 3 | Hard | Fitness | Javorníky Traverse | Complete a three-day ridge walk that crosses Veľký Javorník. | — |
| q-010 | Western & Central | Veľký Tribeč | Tribeč | 830 | 20 | 2 | Easy | Exploration | Old Stones of Tribeč | Find an old stone wall, marker or ruin along the route and photograph it. | — |
| q-011 | Western & Central | Vtáčnik | Vtáčnik | 1346 | 30 | 2 | Medium | Nature | Volcanic Rocks | Find the most striking rock formation on the Vtáčnik ridge. | — |
| q-012 | Western & Central | Sitno | Štiavnické vrchy | 1009 | 18 | 2 | Easy | Camp Life | Sitno Brew | Brew a hot drink at a viewpoint on your way up Sitno. | — |
| q-013 | Western & Central | Skalka | Kremnické vrchy | 1232 | 17 | 2 | Easy | Camp Life | First Overnighter | Pack for one night, hike to Skalka and write down one thing you will leave at home next time. | — |
| q-014 | Western & Central | Flochová | Kremnické vrchy | 1317 | 28 | 2 | Medium | Mindfulness | Quiet Summit | Walk the last kilometre to Flochová without headphones or talking. | — |
| q-015 | Western & Central | Poľana | Poľana | 1458 | 30 | 2 | Medium | Nature | Rim of the Old Volcano | Walk part of the Poľana volcanic rim and find signs of wildlife without approaching any animal. | Protected area: follow local rules. |
| q-016 | Eastern & Southern | Fabova hoľa | Muránska planina | 1439 | 26 | 2 | Medium | Exploration | Above the Plateau | Climb Fabova hoľa and name three places you can see from the route using your map. | Protected area: follow local rules. |
| q-017 | Eastern & Southern | Tomášovský výhľad | Slovenský raj | 680 | 16 | 2 | Easy | Photography | Over the Hornád | Photograph the Hornád valley from Tomášovský výhľad, staying well back from the edge. | National park: camp only at official sites. |
| q-018 | Eastern & Southern | Suchá Belá | Slovenský raj | 959 | 17 | 2 | Medium | Exploration | Ladders and Water | Climb through Suchá Belá and photograph your favourite waterfall from a safe spot. | One-way gorge (upwards only), entry fee possible; camp only at official sites. |
| q-019 | Eastern & Southern | Zádielska tiesňava | Slovenský kras | 600 | 15 | 2 | Easy | Nature | Walls of Zádiel | Walk the Zádiel gorge and find the rock tower that impresses you most. | National park: stay on marked trails. |
| q-020 | Eastern & Southern | Kojšovská hoľa | Volovské vrchy | 1246 | 36 | 3 | Medium | Fitness | Eastern Long Walk | Cross Kojšovská hoľa on a three-day walk and record your distance each day. | — |
| q-021 | Eastern & Southern | Minčol | Čergov | 1157 | 34 | 3 | Medium | Mindfulness | Čergov Solitude | Write a short journal note at sunrise or sunset on your Čergov ridge walk. | — |
| q-022 | Eastern & Southern | Šimonka | Slanské vrchy | 1092 | 32 | 3 | Medium | Nature | Highest of Slanské | Find the oldest-looking tree on the way to Šimonka. | — |
| q-023 | Eastern & Southern | Sninský kameň | Vihorlatské vrchy | 1006 | 22 | 2 | Easy | Photography | Stone Above Snina | Photograph the Sninský kameň rock from below and the view from the top. | Protected area: follow local rules. |
| q-024 | Eastern & Southern | Kremenec | Poloniny | 1221 | 30 | 2 | Hard | Exploration | Three Borders | Reach Kremenec, where Slovakia, Poland and Ukraine meet. | National park and state border: carry ID, stay on the Slovak and marked side. |
| q-025 | Higher Ranges | Kriváň | Vysoké Tatry | 2495 | 18 | 2 | Hard | Fitness | Slovak Symbol | Reach the summit of Kriváň and note your start and summit times. | TANAP: sleep in official accommodation; seasonal closure from 1 Nov to 31 May. |
| q-026 | Higher Ranges | Kôprovský štít | Vysoké Tatry | 2363 | 24 | 2 | Hard | Photography | Lakes Below | Photograph the mountain lakes seen on the way to Kôprovský štít. | TANAP: sleep in official accommodation; seasonal closure from 1 Nov to 31 May. |
| q-027 | Higher Ranges | Ďumbier | Nízke Tatry | 2045 | 38 | 3 | Hard | Fitness | Low Tatras Crest | Traverse the main ridge over Ďumbier on a three-day trip. | National park: use huts and official sites. |
| q-028 | Higher Ranges | Kráľova hoľa | Nízke Tatry | 1946 | 42 | 3 | Hard | Mindfulness | Spring of Legends | Finish an eastern ridge section at Kráľova hoľa and reflect on the hardest moment of the trip. | National park: use huts and official sites. |
| q-029 | Higher Ranges | Veľký Rozsutec | Malá Fatra | 1610 | 20 | 2 | Hard | Photography | Jagged Crown | Photograph Veľký Rozsutec from the best viewpoint you find. | National park: chains and possible seasonal closures; camp only where allowed. |
| q-030 | Higher Ranges | Veľký Kriváň | Malá Fatra | 1709 | 28 | 2 | Medium | Camp Life | Ridge Weekend | Cross Veľký Kriváň and share a summit snack you packed yourself. | National park: use huts and official sites. |
| q-031 | Higher Ranges | Ostredok | Veľká Fatra | 1596 | 32 | 3 | Medium | Nature | Roof of Veľká Fatra | Walk the grassy crest to Ostredok and note how the weather changes. | National park: use huts and official sites. |
| q-032 | Higher Ranges | Ploská | Veľká Fatra | 1532 | 26 | 2 | Medium | Camp Life | Salaš Country | Plan your water carry to Ploská and record how much you actually drank. | National park: use huts and official sites. |
| q-033 | Higher Ranges | Veľký Choč | Chočské vrchy | 1611 | 15 | 2 | Medium | Photography | Panorama of Choč | Take a panorama from Veľký Choč and count the ranges you can identify. | Protected area: follow local rules. |
| q-034 | Higher Ranges | Babia hora | Oravské Beskydy | 1723 | 22 | 2 | Hard | Mindfulness | Windy Mother | Stand at Babia hora, turn a full circle slowly and name what you see in each direction. | Exposed border summit: check the forecast; protected area. |
| q-035 | Higher Ranges | Veľká Rača | Kysucké Beskydy | 1236 | 27 | 2 | Medium | Exploration | Kysuce Border Walk | Find a border marker near Veľká Rača and sketch or describe the view. | — |

---

## 5. Navigation, Screens & Visual Design

```
RootNavigator (native stack)
├── Tabs (bottom tabs, custom floating tab bar, initial tab = My Packs)
│   ├── My Packs      → PacksListScreen
│   ├── Gear Locker   → GearLockerScreen
│   ├── ( + )         → QuickAddMenu (a button in the bar, not a route)
│   ├── Sidequests    → SidequestsScreen
│   └── Journal       → JournalScreen
└── GearForm · PackForm · PackDetail · SelectGear · CompleteQuest · JournalDetail   (pushed, tab bar hidden)
```

| Screen | Responsibility | Reads | Writes via |
|---|---|---|---|
| PacksList | Pack cards (name, subtitle, "N items · base X.XX", total kg, category bar), empty state | `usePackSummaries()` | – |
| PackForm | Create/edit name and optional description; delete (edit mode) behind a confirm | `packStore` | `packStore.create/update/remove` |
| PackDetail | Header with edit/delete menu, total and base weight, category bar, "Packed X/Y · packed g / planned g", progress bar, checklist rows, "Add gear" | `usePackLoadout(packId)` | `packStore.togglePacked` |
| SelectGear | Switch per gear item to add or remove it from this pack | `gearStore`, `packStore` | `packStore.setItemInPack` |
| GearLocker | Swipeable summary (items per category; Base / Consumable / Worn / Total plus per-category weights), item cards | `gearStore` | – |
| GearForm | Photo, Basic Info, Extra Info, Notes, Save; inline validation; delete (edit mode) behind a confirm | `gearStore` | `gearStore.add/update/remove` |
| Sidequests | Generate, Reroll, Accept, active quest card with Complete and Abandon; the card shows the §4.6 details | `questStore` | `questStore.*` |
| CompleteQuest | Camera/gallery source, photo preview, optional note, GPS status line, Save | `questStore` | `completeQuestService.completeQuest` |
| Journal | Newest-first cards (thumbnail, title, date, optional coordinates) with an Edit action; search and filters (Step 7) | `journalStore`, `packStore` | – |
| JournalForm (Step 7) | Create or edit: photo, title, linked sidequest, date and time, mountain range, pack, notes; delete (edit mode) behind a confirm | `journalStore`, `packStore` | `journalStore.create/update/remove` |
| JournalDetail | Full photo, description, timestamp, coordinates, note | `journalStore` | – |

**Switching packs** means opening another card from My Packs. There is no "active pack" state.

### 5.1 Visual design (reference screenshots in `references/`)
The screenshots (`packs-list.jpg`, `gear-inventory.jpg`, `add-gear-form.jpg`) are git-ignored local files that come from another app. Use them for **layout and style only**: do not copy its logo, name or content, and ignore its "Find Gear", "Find Packs", and compare elements. Search (Step 7) uses the visible search field described in Step 7, not the header icon. Where a screenshot and this document disagree, this document wins.

Light theme by default; Step 10 adds a dark one (§7). `theme/colors.ts` defines:

| Token | Value | Use |
|---|---|---|
| `background` | `#FFFFFF` | screens |
| `headerPill` | `#85BBC6` | header pills |
| `tabBar` / `tabActive` | `#68ACBA` / `#A0C9D2` | floating bar / selected item |
| `primary` | `#3C8A99` | primary buttons |
| `accent` | `#1F6F7A` | large weight figures |
| `text` / `textMuted` | `#15272B` / `#6B7F85` | |
| `cardBorder` | `#DDE7E9` | pack cards |
| `itemCard` | `#E0FBFD` | gear item cards |
| `panel` / `field` | `#E4EAEC` / `#F7FBFC` | summary card / form sections |
| `segments` | `#1F5F68`, `#2A8693`, `#3FB3C0`, `#90D3DD`, `#CBD3D5` | neutral greys and teals; no longer used for category bars after Step 7 |
| `categoryColors` (Step 7) | Shelter `#8FBF9F` · Sleep System `#A9B4E0` · Cooking `#E8B58F` · Clothing `#D9A5B8` · Electronics `#E3D08A` · Backpack `#C2A68C` (Step 8) · Other `#B8C2C4` | gear cards, summary bars, filter pills, pack category bars; dark `text` on top |

Shared elements:
- **Pill header** (`PillHeader`): rounded pill at top left with a tent icon (`MaterialCommunityIcons` `tent`) and the screen title, or a back arrow on pushed screens; an optional second pill at top right holds actions. No action means no right pill.
- **Cards:** corner radius 16–24.
- **Floating tab bar:** rounded bar floating above the bottom safe-area inset, order My Packs · Gear Locker · white circular `+` · Sidequests · Journal, icon above label, selected item in a lighter rounded highlight. Icons (`MaterialCommunityIcons`): `bag-personal`, `clipboard-text`, `plus`, `compass`, `book-open-variant`. Tab screens pad their scroll content so the last row is not hidden behind the bar.
- **Quick add (`+`):** opens a small menu with "New pack" and "New gear item".

**Cross-screen data flow**
1. *Gear edit:* `GearForm → gearStore.update → SQLite → store state`. Locker totals and every pack's weights derive from `gearStore.items`, so they update on the next render.
2. *Gear delete:* `gearStore.remove → DELETE (cascades pack_items) → delete photo file → packStore.dropGear(id)`.
3. *Pack delete:* `packStore.remove → DELETE (cascades pack_items) → store state`, then navigate back to My Packs.
4. *Quest completion:* `Sidequests → CompleteQuest → completeQuestService → photoStorage + journalRepository (transaction) → questStore.clearActive + journalStore.prepend → Journal`.

UX rules: destructive actions use a confirm dialog; lists have empty states. Weights display as `2,350 g (2.35 kg)` for totals, `850 g` for items under 1 kg, `1.17 kg` for items of 1 kg or more, and `9.57 kg` on pack cards.

---

## 6. State Management & Offline Persistence Strategy

### 6.1 Layers and database access
```
Screen → Zustand store → Repository (storage/*) → Db (expo-sqlite) / photoStorage (expo-file-system)
```
- `database.ts` exposes `getDb(): Db` backed by **one** `await openDatabaseAsync('backquest.db')` connection. It also exposes `initDatabase()` (open, PRAGMAs, migrate) and `__setDbForTests(db: Db)`.
- Repositories always obtain the connection through `getDb()`, so tests inject the in-memory adapter.
- If `SQLiteDatabase` is not structurally assignable to `Db` under the pinned SDK typings, `database.ts` wraps it in a thin adapter. No other file changes.

### 6.2 Write-through (not optimistic)
Validate, then `await` the repository write, then update store state from the persisted result. On failure, state is left unchanged and the store sets `lastError`. The UI never shows data that is not on disk.

### 6.3 Bootstrap
`App.tsx`: `SplashScreen.preventAutoHideAsync()` → `initDatabase()` → `hydrateAll()` → `SplashScreen.hideAsync()` → render `RootNavigator`. On failure it renders `ErrorState` with a Retry button.

### 6.4 Derived data
- `computeWeightSummary(items)` (pure) feeds `useWeightSummary()` (exported from `gearStore.ts`).
- `summarizePack(rows, gearItems)` (pure, `utils/packSummary.ts`) feeds `usePackLoadout(packId)` and `usePackSummaries()` (in `packSelectors.ts`). It ignores orphan rows.
- `gearStore` calls `packStore.getState().dropGear(id)` after a successful delete. `packStore` never imports `gearStore`, which avoids an import cycle.

### 6.5 Sidequests
`pickRandomQuest(pool, excludeIds, rng = Math.random)` is pure and takes an injectable RNG for deterministic tests. Generate uses `excludeIds = []`. Reroll uses `[candidate.id]`, so the result differs from the candidate whenever the pool has more than one quest. The candidate is in-memory only. Accept persists `active_quest`. While a quest is active, the generator is hidden.

### 6.6 Photo persistence (Android-safe, modern `expo-file-system`)
`photoStorage.ts` is the only module importing `expo-file-system`. `PhotoFolder = 'gear' | 'journal'`.

| Function | Implementation notes |
|---|---|
| `ensureDir(folder)` | `new Directory(Paths.document, folder).create({ idempotent: true, intermediates: true })` |
| `importPhoto(sourceUri, folder, ext?)` | `ensureDir`, then `new File(sourceUri).copy(new File(Paths.document, folder, name))`, assert `dest.exists && dest.size > 0`, return the **relative** path `<folder>/<name>` |
| `resolvePhotoUri(rel)` | `new File(Paths.document, rel).uri` |
| `deletePhoto(rel)` | Delete if it exists, and never throw |
| `deleteQuietly(uri)` | Best-effort delete of the picker's cache file |

Screens get display URIs through `imageService.photoUri(rel)`, which wraps `resolvePhotoUri`.

**Gear photos** (handled by `gearStore`): `add(input, newPhotoUri?)` and `update(id, input, newPhotoUri?)` import the new file first, then write the row with the new `photoPath`. If the write fails, the new file is deleted. After a successful write, a replaced or removed old file is deleted. `remove(id)` deletes the file after the row.

**Quest photos**, save ordering in `completeQuestService.completeQuest()`:
1. `importPhoto(sourceUri, 'journal')` copies the file into persistent storage.
2. `journalRepository.insertEntryAndClearActiveQuest` runs one `withTransactionAsync` that inserts the journal row and deletes `active_quest`.
3. If step 2 throws, `deletePhoto` removes the copied file and the error is rethrown. The active quest remains.
4. On success, best-effort delete of the cache original.

Android safeguards:
- **Process death during camera capture:** `imageService.recoverPendingPhoto()` calls `ImagePicker.getPendingResultAsync()` on `GearForm` and `CompleteQuest` mount.
- **Lazy permissions:** the camera permission is requested only when "Take photo" is tapped. If denied, the UI offers the gallery. The gallery path needs no storage permission.
- **GPS:** `locationService.getCoordsOrNull()` never throws. If permission is denied it returns `null`, and it does not re-prompt when `canAskAgain === false`. Otherwise it tries `getLastKnownPositionAsync({ maxAge: LOCATION_MAX_AGE_MS })`, so a stale position (for example from home) is never saved, and then `getCurrentPositionAsync({ accuracy: Balanced })` raced against `LOCATION_TIMEOUT_MS`.
- **Double-submit guard:** the Save button is disabled while saving, so there are no concurrent writes during the transaction.

### 6.7 Offline guarantee
No code path performs a network request. Every core feature depends only on local resources (SQLite, files, camera/gallery, optional GPS).

---

## 7. Implementation Steps

Each step is one `/implement DESIGN.md <n>` run. A step is **complete** only when `npx tsc --noEmit` and `npm test` both exit 0 (§8.1) and `git diff --name-only` (including untracked) is a subset of that step's **Allowed files**. Steps must run in order. Step *n* may rely on everything from steps < *n* and nothing from later steps.

### Step 1 – Project scaffold, test runner, types & pure core
**Goal:** Establish the repository as an Expo TypeScript project with a working `npm test` and `npx tsc --noEmit`, and deliver the type definitions plus pure logic that later steps depend on. Covers the pure logic of **US 1.1** (validation) and **US 1.2** (weight math).

**Actions**
1. Scaffold the Expo `blank-typescript` project **into the repository root**. If `create-expo-app` refuses a non-empty directory, scaffold into a temporary directory and copy the generated files in. `SPEC.md` and `DESIGN.md` must not be moved, overwritten, or edited.
2. `tsconfig.json`: extend `expo/tsconfig.base`, `strict: true`, `resolveJsonModule: true`, `paths: { "@/*": ["src/*"] }`.
3. Jest configuration in `package.json`: `"jest": { "preset": "jest-expo", "moduleNameMapper": { "^@/(.*)$": "<rootDir>/src/$1" }, "testMatch": ["**/__tests__/**/*.test.ts?(x)"] }`, plus `"transformIgnorePatterns"` per the jest-expo documentation for the pinned SDK.
4. Scripts: `"test": "jest --ci"`, `"typecheck": "tsc --noEmit"`.
5. Implement the types, constants, and utilities below.
   - `utils/weight.ts`: `computeWeightSummary`, `gramsToKg` (2 decimals), `formatGrams` (`"850 g"`), `formatGramsAndKg` (`"2,350 g (2.35 kg)"`). Thousands separators use a deterministic regex, not `Intl`.
   - `utils/validation.ts`: `parseWeightInput(text): number | null` (whole grams only) and `validateGearInput(values: GearFormValues): GearValidationResult`.
   - `utils/date.ts`: `nowIso()`, `formatJournalDate(iso)`.
6. Write the tests listed below, including the deprecated-API guard from §2.3.

**Allowed files**
`.gitignore`, `package.json`, `package-lock.json`, `app.json`, `babel.config.js`, `tsconfig.json`, `index.ts`, `App.tsx` (scaffold default, may show a simple "BackQuest" text), `assets/**` (scaffold defaults), `src/types/{gear,trip,sidequest,journal,weight,index}.ts`, `src/constants/{gear,limits}.ts`, `src/utils/{weight,validation,date}.ts`, `src/__tests__/utils/{weight,validation,date}.test.ts`, `src/__tests__/noDeprecatedApis.test.ts`.

**Tests added**
- `weight.test.ts`: empty list gives all zeros. Mixed classes sum correctly. `byCategory` has every category × class key. Totals are exact for large sums. `formatGramsAndKg(2350) === "2,350 g (2.35 kg)"`. `formatGrams(850) === "850 g"`. `gramsToKg(1) === 0.001` is rounded to 0.00 by the display rule.
- `validation.test.ts`: empty or whitespace name rejected. Name over 80 characters rejected. Weight `"0"`, `"-5"`, `"abc"`, `""`, `"12.5"`, and `"100001"` rejected. `"1"` and `"100000"` accepted. Name is trimmed.
- `date.test.ts`: `nowIso()` is a valid ISO UTC string, and `formatJournalDate` formats a fixed input.
- `noDeprecatedApis.test.ts`: scans `App.tsx` and `src/**/*.{ts,tsx}` (excluding itself) for the forbidden tokens in §2.3 and fails if any appear.

**Done when:** `npx tsc --noEmit` and `npm test` pass (≥ 4 test files). `npx expo start` launches the scaffold on the Android emulator or Expo Go (manual, non-gating).

---

### Step 2 – Data model update, storage foundation & navigation shell
**Goal:** Bring the Step 1 types up to the multi-pack model, open and migrate the database, define the `Db` abstraction and test harness, and render the floating bottom navigation with four placeholder screens. No feature logic.

> **Intentional change to Step 1 code.** Step 2 deletes `src/types/trip.ts` (`Trip`, `TripChecklistItem`, …) in favour of `src/types/pack.ts` (`Pack`, `PackItem`, …) and extends `GearItem` with `brand`, `notes` and `photoPath` (plus `weightUnit` in the form state). The matching edits to constants, validation and its tests are part of this step. The scope changed after Step 1 shipped; the verifier must treat these edits as required, not as scope creep.

**Actions**
1. Update `types/{gear,index}.ts`, add `types/pack.ts`, delete `types/trip.ts`, and update `constants/{gear,limits}.ts` to match §4.2.
2. Update `utils/validation.ts`: `parseWeightInput(text, unit): number | null` returns integer grams. Unit `g` accepts whole numbers only. Unit `kg` accepts up to 3 decimals with `.` or `,` and converts without floating-point error. `validateGearInput` also validates brand and notes length, maps empty brand/notes to `null`, and passes `photoPath` through.
3. `storage/types.ts` (the `Db` interface from §4.2), `storage/migrations.ts` (v1 SQL from §4.3), and `storage/database.ts` (`initDatabase`, `getDb`, `__setDbForTests`; no seed).
4. `src/__tests__/helpers/testDb.ts`: `createTestDb(): Db`, an in-memory `better-sqlite3` adapter that applies `PRAGMA foreign_keys = ON`, implements the five `Db` methods, and implements `withTransactionAsync` with `BEGIN`/`COMMIT`/`ROLLBACK`.
5. Navigation: `types/navigation.ts`, `RootNavigator.tsx` (registers only `Tabs`), `TabNavigator.tsx` (4 tabs using `FloatingTabBar` as the custom `tabBar`), `FloatingTabBar.tsx` and `QuickAddMenu.tsx` per §5.1. The `+` button opens the menu; both entries are shown disabled until Steps 3 and 4.
6. Four placeholder screens with a `PillHeader` and a short centered text. `theme/*` per §5.1 and `components/common/{Screen,ErrorState,PillHeader}.tsx`.
7. `store/bootstrap.ts` exports `bootstrap()` (currently `initDatabase()` only). `App.tsx` implements the §6.3 splash/bootstrap/error flow.

No package or `app.json` change is needed (§2.2).

**Allowed files**
`App.tsx`, `src/types/{gear,pack,trip,index,navigation}.ts`, `src/constants/{gear,limits}.ts`, `src/utils/validation.ts`, `src/storage/{types,database,migrations}.ts`, `src/store/bootstrap.ts`, `src/navigation/{RootNavigator,TabNavigator,FloatingTabBar,QuickAddMenu}.tsx`, `src/screens/packs/PacksListScreen.tsx`, `src/screens/gear/GearLockerScreen.tsx`, `src/screens/quests/SidequestsScreen.tsx`, `src/screens/journal/JournalScreen.tsx`, `src/theme/{colors,spacing,typography}.ts`, `src/components/common/{Screen,ErrorState,PillHeader}.tsx`, `src/__tests__/helpers/testDb.ts`, `src/__tests__/storage/migrations.test.ts`, `src/__tests__/utils/validation.test.ts`, `src/__tests__/utils/weight.test.ts` (fixture only: the new `GearItem` fields).

**Tests added or updated**
- `validation.test.ts`: existing cases keep passing with unit `g`. `"1.17"` kg → 1170 and `"0,5"` kg → 500. `"1.2345"` kg, `"0"` kg and `"100.001"` kg are rejected. Over-long brand and notes are rejected. Blank brand and notes become `null`.
- `migrations.test.ts` (via `createTestDb`):
  - Fresh DB migrates to `user_version = 1`, and all five tables exist (`gear_items`, `packs`, `pack_items`, `active_quest`, `journal_entries`).
  - Running the migration twice is a no-op, and a fresh DB has no packs.
  - `CHECK` constraints reject: weight ≤ 0, an invalid category, an invalid weight class, a blank pack name, a second `active_quest` row (`id ≠ 1`), and a journal row with latitude but no longitude.
  - Cascades: deleting a `gear_items` row or a `packs` row removes its `pack_items` rows. Deleting a pack leaves gear in place.

**Done when:** gating commands pass. Manual: the app launches to My Packs with the floating bar and four tabs, and relaunching does not re-run migrations.

---

### Step 3 – Epic 1: Gear Locker (US 1.1, 1.2, 1.3)
**Goal:** Complete gear CRUD, with optional photo, and a live weight breakdown.

**Visual reference:** `references/gear-inventory.jpg` (category summary bars and item cards with name, brand, weight) and `references/add-gear-form.jpg` (photo picker, Basic Info, Extra Info, Notes, Save button). Read both before building the UI; §5.1 applies.

**Actions**
1. `storage/gearRepository.ts`: `listGear` (ordered by name, case-insensitive), `createGear(input)`, `updateGear(id, input)`, `deleteGear(id)`, with row↔model mapping and ISO timestamps.
2. `storage/photoStorage.ts` and `services/imageService.ts` (`pickFromCamera`, `pickFromGallery`, both `mediaTypes: ['images']` and `quality: PHOTO_QUALITY`, returning `{ uri } | null` on cancel and a typed result when camera permission is denied; `recoverPendingPhoto`; `photoUri`) per §6.6.
3. `store/gearStore.ts`: `items`, `lastError`, `hydrate`, `add`, `update`, `remove` (write-through, photo handling per §6.6), plus `useWeightSummary()`.
4. `utils/weight.ts`: add `formatItemWeight` and `countByCategory`.
5. `GearLockerScreen`: swipeable summary (page 1 `CategorySummaryCard`: item-count bar per category, longest = the largest count, sorted descending; page 2 `WeightSummaryCard` with `CategoryBreakdownList`) using a paging `ScrollView` with page dots, then the item cards (name, brand, weight), empty state.
6. `GearFormScreen`, top to bottom: photo area with "Add photo" / "Change photo" (camera, gallery, remove); **Basic Info** (Item Name*, Brand, Weight* with g/kg unit); **Extra Info** (Category*, Weight Class*); **Notes** (optional); full-width "Save Item". Edit mode adds delete behind a confirm. Inline errors. Save is disabled while saving.
7. Register `GearForm`, enable "New gear item" in `QuickAddMenu`, and hydrate `gearStore` in `bootstrap.ts`.
8. `app.json`: add the `expo-image-picker` plugin and the `CAMERA` Android permission.

**Allowed files**
`app.json`, `src/storage/{gearRepository,photoStorage}.ts`, `src/services/imageService.ts`, `src/store/{gearStore,bootstrap}.ts`, `src/utils/weight.ts`, `src/navigation/{RootNavigator,QuickAddMenu}.tsx`, `src/screens/gear/{GearLockerScreen,GearFormScreen}.tsx`, `src/components/common/{Button,TextField,OptionPicker,EmptyState,ConfirmDialog,SectionHeader}.tsx`, `src/components/gear/{GearListItem,CategorySummaryCard,WeightSummaryCard,CategoryBreakdownList,PhotoPickerHeader}.tsx`, `src/__tests__/storage/{gearRepository,photoStorage}.test.ts`, `src/__tests__/store/gearStore.test.ts`, `src/__tests__/utils/weight.test.ts`.

**Tests added**
- `gearRepository.test.ts`: create returns an id and timestamps. List returns inserted items after re-reading, including brand, notes and photo path. Update changes fields and `updatedAt`. Delete removes the row. Invalid data surfaces a DB error.
- `photoStorage.test.ts` (`expo-file-system` mocked with an in-memory fake): `importPhoto` returns a relative `<folder>/…` path and the copy exists with non-zero size. `deletePhoto` on a missing file does not throw. `resolvePhotoUri` is built from `Paths.document`.
- `gearStore.test.ts` (`__setDbForTests`, `photoStorage` mocked): `add`, `update`, `remove` update state. A failed write leaves state unchanged, sets `lastError` and deletes the newly imported photo. Replacing or deleting removes the old photo. A new `hydrate()` returns the same items (restart simulation). `computeWeightSummary` over store items is correct after add, update, and remove.
- `weight.test.ts`: `formatItemWeight(954) === "954 g"`, `formatItemWeight(1170) === "1.17 kg"`, `countByCategory` counts per category.

**Done when:** gating commands pass. Manual: add, edit, and delete gear with and without a photo; totals change instantly; items and photos survive an app restart.

---

### Step 4 – Epic 2: My Packs (US 2.1, 2.2, 2.3)
**Goal:** Multiple packs with their own gear, check-off state, totals and category bar, closing the cross-epic US 1.3 requirement.

**Visual reference:** `references/packs-list.jpg` (pill header, rounded pack cards, segmented category bar, floating bottom navigation). Read it before building the UI; §5.1 applies. Pack detail has no screenshot: reuse the same header, cards and bar.

**Actions**
1. `utils/packSummary.ts`: `summarizePack(rows, gearItems): PackSummary`, and `validatePackInput` for name and description limits.
2. `storage/packRepository.ts`: `listPacks` (oldest first), `createPack(input)`, `updatePack(id, input)`, `deletePack(id)`, `listPackItems()` (all packs), `addItem(packId, gearId)` (idempotent via `INSERT OR IGNORE`), `removeItem`, `setPacked(packId, gearId, packed)`.
3. `store/packStore.ts`: `packs`, `rows`, `lastError`, `hydrate`, `create`, `update`, `remove`, `setItemInPack`, `togglePacked`, `dropGear`. `store/packSelectors.ts`: `usePackLoadout(packId)`, `usePackSummaries()`.
4. Modify `gearStore.remove` to call `packStore.getState().dropGear(id)` after the DB delete succeeds.
5. `PacksListScreen`: one `PackCard` per pack (name, description if set, total in large kg, "N items · base X.XX", `CategoryBar`); an empty pack shows "0.00 kg", "0 items" and no bar. Empty state when there are no packs. Tap opens `PackDetail`.
6. `PackFormScreen` (create/edit, delete behind a confirm), `PackDetailScreen` (§5 table) and `SelectGearScreen`, with `ChecklistRow` and `PackProgressBar`.
7. Register `PackForm`, `PackDetail`, `SelectGear`; enable "New pack" in `QuickAddMenu`; hydrate `packStore` in `bootstrap.ts`.

**Allowed files**
`src/utils/packSummary.ts`, `src/storage/packRepository.ts`, `src/store/{packStore,packSelectors,gearStore,bootstrap}.ts`, `src/navigation/{RootNavigator,QuickAddMenu}.tsx`, `src/screens/packs/{PacksListScreen,PackDetailScreen,PackFormScreen,SelectGearScreen}.tsx`, `src/components/packs/{PackCard,CategoryBar,ChecklistRow,PackProgressBar}.tsx`, `src/__tests__/utils/packSummary.test.ts`, `src/__tests__/storage/packRepository.test.ts`, `src/__tests__/store/{packStore,gearStore}.test.ts`.

**Tests added**
- `packSummary.test.ts`: planned, packed and base grams and counts are correct. Orphan rows are ignored. An empty pack gives zeros and no segments. Segments are the top 4 categories by weight plus the combined rest. Changing a gear weight changes the totals. Blank or over-long pack names are rejected.
- `packRepository.test.ts`: create, update, delete persist. Add is idempotent. `setPacked` in one pack does not affect another. Deleting a pack or a gear item cascades to `pack_items`.
- `packStore.test.ts`: two packs keep independent items and packed state, also after a fresh `hydrate()`. Removing a pack removes its rows only. After `gearStore.remove(id)`, the row disappears from every pack. A failed write leaves state unchanged and sets `lastError`.

**Done when:** gating commands pass. Manual: create two packs, add gear to both, check items off in one, edit a gear weight and see both follow, delete a pack and confirm the gear remains.

---

### Step 5 – Epic 3 (part 1): Sidequest generator (US 3.1)
**Goal:** Bundled quest pool, generate and reroll, accept one active quest, and persist it.

**Actions** (`SidequestsScreen` keeps its `PillHeader` and leaves room for the floating bar, §5.1)

> **Intentional change to Step 1 code.** This step extends `Sidequest` in `src/types/sidequest.ts` with the fields in §4.2. That edit is required, not scope creep.

1. Update `types/sidequest.ts` to match §4.2. `data/sidequests.json`: the 35 quests of §4.6, exactly. `data/sidequests.ts`: typed export `SIDEQUEST_POOL: Sidequest[]` with a runtime guard.
2. `utils/questPicker.ts`: `pickRandomQuest(pool, excludeIds, rng?)`.
3. `questRepository.ts`: `getActiveQuest`, `setActiveQuest(sidequestId, acceptedAt)` (upsert on `id = 1`), `clearActiveQuest`.
4. `questStore.ts`: `candidate`, `active`, `hydrate`, `generate`, `reroll`, `accept`, `abandon`, `clearActive` (store-only clear used after completion in Step 6).
5. UI: `SidequestsScreen` (Generate / Reroll / Accept / active card with Complete and Abandon) and `QuestCard`. The card shows title, description, place and elevation, range, "≈ N km", duration ("Day hike" or "N days"), difficulty and, when present, the note. It also shows the fixed line "Check current trail closures and overnight rules before you go." The Complete button is rendered but disabled in this step. `bootstrap.ts` hydrates `questStore`.

**Allowed files**
`src/types/sidequest.ts`, `src/data/{sidequests.json,sidequests.ts}`, `src/utils/questPicker.ts`, `src/storage/questRepository.ts`, `src/store/{questStore,bootstrap}.ts`, `src/screens/quests/SidequestsScreen.tsx`, `src/components/quests/QuestCard.tsx`, `src/__tests__/utils/questPicker.test.ts`, `src/__tests__/data/sidequestsData.test.ts`, `src/__tests__/storage/questRepository.test.ts`, `src/__tests__/store/questStore.test.ts`.

**Tests added**
- `sidequestsData.test.ts`: pool length is 35; unique IDs; non-empty title, description, place and range; valid `theme`, `difficulty` and `region`; positive integer `elevationM`; positive `distanceKm`; `days` in 1..3; region counts 15 / 9 / 11; every difficulty is present; the runtime guard rejects a malformed entry.
- `questPicker.test.ts`: returns an element of the pool. Never returns an excluded ID (checked across all RNG outputs 0…1). A single-quest pool does not hang and returns that quest. An empty pool returns `null`.
- `questRepository.test.ts`: set, get, and clear. A second `setActiveQuest` replaces the first (still one row).
- `questStore.test.ts`: `reroll` always differs from the previous candidate. `accept` persists, and a fresh `hydrate()` restores the active quest. `generate` is a no-op while a quest is active. `abandon` clears both store and DB.

**Done when:** gating commands pass. Manual: generate, reroll, accept, restart the app, and the quest is still active.

---

### Step 6 – Epic 3 (part 2): Photo completion & Journal (US 3.2, 3.3) + final acceptance
**Goal:** Complete a quest with a camera or gallery photo, persist it safely, and browse the journal.

**Actions**
1. `app.json`: add the `expo-location` plugin and the Android permissions `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION`. (`expo-image-picker` and `CAMERA` were added in Step 3.)
2. Reuse `photoStorage.ts` and `imageService.ts` from Step 3 (folder `'journal'`); do not duplicate them.
3. `locationService.ts`: `getCoordsOrNull()` (§6.6).
4. `journalRepository.ts`: `listEntries()` (newest first), `getEntry(id)`, `insertEntryAndClearActiveQuest(input)` (single transaction).
5. `completeQuestService.ts`: `completeQuest({ sidequest, sourceUri, note, coords })` implements the ordering and rollback in §6.6.
6. `journalStore.ts`: `entries`, `hydrate`, `addEntry`. Wire `bootstrap.ts`.
7. UI in the §5.1 style: `CompleteQuestScreen`, `JournalScreen`, `JournalDetailScreen`, `JournalCard`. Enable the Complete button in `SidequestsScreen` to navigate to `CompleteQuest`. Register `CompleteQuest` and `JournalDetail` in `RootNavigator`.

**Allowed files**
`app.json`, `src/storage/journalRepository.ts`, `src/services/{locationService,completeQuestService}.ts`, `src/store/{journalStore,bootstrap}.ts`, `src/navigation/RootNavigator.tsx`, `src/screens/quests/{SidequestsScreen,CompleteQuestScreen}.tsx`, `src/screens/journal/{JournalScreen,JournalDetailScreen}.tsx`, `src/components/journal/JournalCard.tsx`, `src/__tests__/storage/journalRepository.test.ts`, `src/__tests__/store/journalStore.test.ts`, `src/__tests__/services/{locationService,completeQuestService}.test.ts`.

**Tests added**

- `locationService.test.ts` (`expo-location` mocked): granted returns coordinates. Denied returns `null` and does not call the position APIs. `canAskAgain === false` means no re-prompt. A timeout, or a thrown error, returns `null`.
- `journalRepository.test.ts`: insert stores the snapshot fields and nullable coordinates. `listEntries` is newest first. The insert and the `active_quest` delete are atomic (a forced failure leaves the quest in place and no journal row).
- `completeQuestService.test.ts`: with coordinates the entry has them. With `null` coordinates the entry saves without them. On DB failure the copied photo is deleted and the active quest remains. On success the active quest is cleared and the entry has the current timestamp.
- `journalStore.test.ts`: `hydrate()` returns persisted entries newest first (restart simulation). `addEntry` prepends.

**Final acceptance (manual, non-gating, performed after the gating commands pass):** run the full journey in airplane mode. Clear the app cache and confirm photos remain. Test camera denied, location denied, and location "don't ask again".

**Done when:** gating commands pass and every row of the §9 matrix is satisfied.

---

### Step 7 – Usability: journal editing, search & filters, category colors (US 1.4, 2.4, 3.4, 3.5)
**Goal:** Search and filter Gear Locker, My Packs and Journal, give each gear category a color used across the whole app, and let the hiker add, edit and delete journal entries.

> **Intentional changes to earlier steps.** The pack category bar (below), the journal schema, `JournalEntry` (`questTitle` becomes `title`; `sidequestId`, `questDescription`, `photoPath` become nullable), and the code and tests that use them all change in this step. That is required, not scope creep.

**Actions**
1. `npx expo install @testing-library/react-native test-renderer -- --save-dev`. Check the library's current docs before writing tests (its `render` and event APIs are async in v14).
2. `types/journal.ts` and `types/navigation.ts` per §4.2. Migration 2 per §4.3.1; `SCHEMA_VERSION = 2`.
3. `storage/journalRepository.ts`: add `createEntry(input)`, `updateEntry(id, input)`, `deleteEntry(id)`; update the existing functions to the new columns. `completeQuestService` writes `title`, `packId: null`, `mountainRange: null`.
4. `store/journalStore.ts`: add `create(input, newPhotoUri?)`, `update(id, input, newPhotoUri?)`, `remove(id)` and `unlinkPack(packId)`. Photo ordering and rollback are the same as for gear in §6.6 (folder `journal`). Write-through; entries stay newest first after a date change. `packStore.remove` calls `unlinkPack` after the delete succeeds; `journalStore` never imports `packStore`.
5. Pure helpers: `utils/search.ts` (`normalizeText`, ignoring case and diacritics, so "krivan" finds "Kriváň"; `matchesQuery`, where every word of the query must appear; `filterGear`; `filterPacks`), `utils/journalFilter.ts` (`filterJournal`, taking the range/region lookup as an argument), `utils/date.ts` (`toLocalDateTimeParts`, `parseLocalDateTime`), `utils/validation.ts` (`validateJournalInput`).
6. `theme/colors.ts`: `categoryColors: Record<GearCategory, string>` per §5.1.
7. `components/common/{SearchBar,FilterChips}.tsx`. `SearchBar` has a clear button. `FilterChips` is a horizontally scrolling single-select row with an optional color dot per chip.
8. **Gear Locker:** search field and two chip rows (category; All/Base/Consumable/Worn) fixed above the list. Cards get a left accent border and a category pill with the name; summary bars and the breakdown use the category colors. The summary always counts all gear, not the filtered list.
9. **My Packs:** search field above the cards. The category bar on pack cards and in pack detail (`CategoryBar`) uses `categoryColors`, with one segment per category that has weight, heaviest first. `summarizePack` no longer combines a "rest" segment, and `CategorySegment.category` is no longer nullable.
10. **Journal:** search field; chips All / With Photo / Sidequests / Standalone; optional "Range" and "Pack" pickers offering only values present in the journal. Tapping a card opens `JournalDetail`; the card and the detail both have an Edit action opening `JournalForm`; the detail also has Delete behind a confirm. Cards and detail handle a missing photo.
11. **`JournalForm`** (pre-filled in edit mode): photo (add, change, remove; reuse `PhotoPickerHeader`, with its accessibility label as a prop), Title*, Linked sidequest (picker, or none), Date (`YYYY-MM-DD`) and Time (`HH:mm`) in local time, not in the future, Mountain range (picker, only when no sidequest is linked), Pack (picker, or none), Notes, Save. No date-picker library is added. Linking a quest copies its description and clears `mountainRange`; it fills the title only if empty. GPS coordinates are kept as they are and are not editable; standalone entries have none. Creating or editing an entry never changes the active quest.
12. "New journal entry" in `QuickAddMenu` and in the Journal empty state. Filtered-to-nothing lists show "No matches" with a button that clears search and filters. Search and filter values are screen state and are not saved.

**Allowed files**
`package.json`, `package-lock.json`, `src/types/{journal,pack,navigation,index}.ts`, `src/utils/{search,journalFilter,validation,date,packSummary}.ts`, `src/data/sidequests.ts`, `src/theme/{colors,spacing,typography}.ts`, `src/storage/{migrations,journalRepository}.ts`, `src/store/{journalStore,packStore,bootstrap}.ts`, `src/services/completeQuestService.ts`, `src/navigation/{RootNavigator,QuickAddMenu}.tsx`, `src/screens/gear/GearLockerScreen.tsx`, `src/screens/packs/PacksListScreen.tsx`, `src/screens/journal/**`, `src/screens/quests/CompleteQuestScreen.tsx`, `src/components/{common,gear,journal}/**`, `src/components/packs/{PackCard,CategoryBar}.tsx`, `src/__tests__/**` (new tests, and fixture or mock updates in existing ones; existing assertions change only where this step changes behavior).

**Tests added**
- `migrations.test.ts`: a version-1 database with journal rows migrates to 2 with every value preserved; a fresh database reaches 2; running again is a no-op; a blank title is rejected; deleting a pack sets `pack_id` to `NULL`.
- `journalRepository.test.ts`: create a standalone entry without photo or quest; update every editable field; delete.
- `journalStore.test.ts`: create, update, remove; a replaced or removed photo file is deleted; a failed write deletes the newly imported photo and leaves state unchanged; order after a date change; `unlinkPack`.
- `packSummary.test.ts`: all six categories give six segments, heaviest first, with no combined rest. A component test checks that each `CategoryBar` segment has its category color.
- `utils/search.test.ts`, `utils/journalFilter.test.ts`: diacritics, several words, every filter alone and combined with search, empty result.
- `utils/date.test.ts`, `utils/validation.test.ts`: round trip of date parts; invalid and future dates, blank title, long note.
- Component tests (`src/__tests__/components/*.test.tsx`): `SearchBar` typing and clearing; `FilterChips` selection; a gear card shows its category name and color; `JournalCard` without a photo; `GearLockerScreen` filters by search plus category; `JournalFormScreen` in edit mode is pre-filled.

**Done when:** gating commands pass. Manual: upgrade an install that already has journal entries and confirm they are all still there; search and filter each list, including a Slovak name typed without diacritics; edit, re-photo and delete an entry; delete a linked pack and confirm the entry remains.

---

### Step 8 – Backpack category, gear filters while packing, pack on quest completion (US 1.1, 2.2, 3.2)
**Goal:** Add the `Backpack` category, filter gear while adding it to a pack, and link a pack when completing a sidequest.

> **Intentional changes to earlier steps.** `GEAR_CATEGORIES` gains a value, the schema moves to version 3, and tests that count six categories now count seven.

**Actions**
1. `constants/gear.ts`: add `'Backpack'` before `'Other'` (§4.2). Types, the form dropdown, validation, filter pills, summary bars and pack category bars derive from this list; do not hard-code it elsewhere. `theme/colors.ts`: add its color (§5.1).
2. Migration 3 exactly as §4.3.2, `SCHEMA_VERSION = 3`. Existing gear, packs and packed state must survive.
3. `SelectGearScreen`: `SearchBar` and a `FilterChips` row (All plus the 7 categories with color dots) fixed above the list, using `filterGear`; "No matches" with a clear button. Filtering never changes which items are in the pack.
4. Move the pack `OptionPicker` out of `JournalFormScreen` into `components/journal/PackPicker.tsx` (`value: number | null`, `onChange`; reads `packStore`; "None" first). Use it in `JournalFormScreen` and in `CompleteQuestScreen`, where it defaults to None.
5. `completeQuestService.completeQuest` takes `packId: number | null` and stores it on the entry.

No package or `app.json` change.

**Allowed files**
`src/constants/gear.ts`, `src/theme/colors.ts`, `src/storage/migrations.ts`, `src/services/completeQuestService.ts`, `src/screens/packs/SelectGearScreen.tsx`, `src/screens/quests/CompleteQuestScreen.tsx`, `src/screens/journal/JournalFormScreen.tsx`, `src/components/journal/PackPicker.tsx`, `src/components/gear/CategorySummaryCard.tsx`, `src/__tests__/**`.

**Tests added or updated**
- `migrations.test.ts`: a version-2 database with gear in two packs (some items packed) migrates to 3 with all gear, `pack_items` rows and packed flags unchanged; `Backpack` is accepted and an unknown category rejected; a deleted highest id is not reused; foreign keys are on afterwards, including when the migration fails, and a failure leaves version 2 intact; fresh databases reach 3.
- Category tests (`weight`, `packSummary`, `CategoryBar`, `GearListItem`): seven categories, each with a distinct color.
- `completeQuestService.test.ts`: the entry stores the chosen pack, or `null`.
- Component tests: `SelectGearScreen` filters by category and search without changing pack contents; `CompleteQuestScreen` passes the selected pack to `completeQuest`; `PackPicker` lists None and the packs.

**Done when:** gating commands pass. Manual: upgrade an install that has packs and confirm each still holds its items and check marks; add a backpack; filter while packing; complete a quest with a pack and see it on the journal entry.

---

### Step 9 – Gear price and value totals (US 1.5)
**Goal:** Record an optional price per gear item and show value totals.

> **Intentional changes to earlier steps.** `GearItem` gains `price`, the schema moves to version 4, and existing test fixtures gain the new field. Cost tracking was out of scope until this step.

**Actions**
1. `types/{gear,pack}.ts` and `constants/limits.ts` per §4.2. Migration 4 per §4.3.3, `SCHEMA_VERSION = 4`. `gearRepository` reads and writes `price`.
2. `utils/price.ts`: `parsePriceInput(text): number | null | undefined` (`null` for blank; `undefined` when invalid; digits with at most 2 decimals after `.` or `,`; negative values and values above `MAX_PRICE` are invalid), `formatPrice(value)` (`"€149.90"`, `"€1,249.90"`, `"€0.00"`; deterministic, no `Intl`), `sumPrices(items): PriceTotal`, summing in whole cents so there is no floating-point drift.
3. `validateGearInput` validates `priceText` ("Enter a price such as 149.90.") and returns `price`.
4. `GearFormScreen`: **Price (€)** in Basic Info after Weight, optional, `decimal-pad`; edit mode pre-fills two decimals; clearing the field removes the price.
5. `GearListItem` and `ChecklistRow` show the price only when set (`0` counts as set).
6. **Gear Locker:** one line above the summary pages, "Gear value €X", over all gear (not the filtered list). When only some items have a price, add "· N of M priced". Hidden when no item has a price.
7. **Pack Detail:** "Pack value €X" beside the total weight: the value of **every item in the pack**, packed or not (`summarizePack().value`). Same "N of M priced" and hidden rules.

No package or `app.json` change. Pack cards, the selection screen and the journal are unchanged.

**Allowed files**
`src/types/{gear,pack}.ts`, `src/constants/limits.ts`, `src/utils/{price,validation,packSummary}.ts`, `src/storage/{migrations,gearRepository}.ts`, `src/screens/gear/{GearFormScreen,GearLockerScreen}.tsx`, `src/screens/packs/PackDetailScreen.tsx`, `src/components/gear/GearListItem.tsx`, `src/components/packs/ChecklistRow.tsx`, `src/__tests__/**`.

**Tests added or updated**
- `migrations.test.ts`: a version-3 database with gear, packs (with packed flags), an active quest and journal entries migrates to 4 with every row unchanged and `price` `NULL`; a negative price is rejected; fresh databases reach 4.
- `utils/price.test.ts`: `"149.90"` and `"149,9"` accepted, blank is `null`, `"-1"`, `"abc"`, `"1.999"`, `"1,249.90"` and over-limit invalid; formatting; `0.1 + 0.2` sums to `0.3`; unpriced items are not counted.
- `validation`, `gearRepository`, `packSummary` tests: price is validated, persisted, cleared and totalled.
- Component tests: the gear form saves a decimal price and shows the error for a negative one; gear card and checklist row show the price only when set; Gear Locker and Pack Detail show the totals and hide them without prices.

**Done when:** gating commands pass. Manual: upgrade an install with data and confirm everything is still there; add, change and clear a price; check both totals.

---

### Step 10 – Settings and dark mode (US 4.1)
**Goal:** A Settings screen with persisted preferences that change how the app looks and behaves.

> **Intentional changes to earlier steps.** Colors come from a theme hook instead of a static import; weights and prices are formatted according to settings; the pack list order changes from oldest first to newest first by default.

#### A. Settings storage and screen
1. `types/settings.ts`, migration 5 (§4.3.4, `SCHEMA_VERSION = 5`), `storage/settingsRepository.ts`, `store/settingsStore.ts` (defaults, write-through like the other stores). `bootstrap` hydrates settings first.
2. `PillHeader` gains an optional `⋮` pill at the far right, after any action pill (accessibility label "Settings"), passed only by the four tab screens. Route `Settings: undefined`. `screens/settings/SettingsScreen.tsx` has the header with a back pill reading **Settings**, then cards: toggles (Dark mode, Group gear by category, Pin summary cards); **UNITS & DISPLAY**; **DEFAULTS**. The **DATA** card is added in Step 11. Each picker row shows its current value and opens a modal. No "PRO" labels.

#### B. Display preferences
| Setting | Behaviour |
|---|---|
| Dark mode | `theme/colors.ts` exports `lightColors` and `darkColors` with the same keys; `useTheme()` picks one. Every component, the tab bar, modals, the navigation theme and the status bar follow it. No component imports a static palette. |
| Group by category | Gear Locker, Pack Detail and Select gear use section headers in `GEAR_CATEGORIES` order, without empty sections; search and filters still apply. |
| Pin summary | On: a compact card (total weight, value, category bar) stays above the scrolling list in Gear Locker (replacing the two-page pager there) and Pack Detail (base weight and progress keep scrolling). Off: as today. |
| Weight format | `metric`: as today. `grams`: always grams. `imperial`: `"2 lb 3.5 oz"`, under 1 lb `"12.3 oz"` (1 oz = 28.349523125 g, one decimal, never `16.0 oz`). Applies to every displayed weight, not to the form input. |
| Pack order | Alphabetical (case and diacritics ignored), heaviest or lightest by planned weight, newest by `createdAt`; ties by id. Applies to My Packs only. |
| Gear view | Gear Locker only. `standard`: thumbnail when there is a photo, name, brand, category, one line of notes, weight, price. `compact`: one dense row with category color, name, weight, price. |
| Packing mode | Pack Detail. `checklist`: as today. `edit`: rows have a remove-from-pack button instead of a checkbox; the gear itself is not deleted and packed state of other rows is kept. |
| Currency | `formatPrice(value, currency)`: `€149.90`, `$149.90`, `£149.90`, `149.90 Kč`. No conversion; stored numbers are unchanged. The form label and value lines follow. |
| Default categories | When fewer than 7 are selected, Select gear opens on a "My categories" chip that shows only those; "All" and the single-category chips remain. |

Dark palette: background `#101B1F`, headerPill `#2F5F69`, tabBar `#24505A`, tabActive `#3C7380`, primary `#5BB3C2`, accent `#8FD6E0`, text `#E6F2F4`, textMuted `#93ABB1`, cardBorder `#27383E`, itemCard `#17303A`, panel `#1C2A30`, field `#16252B`. Category colors are the same in both themes; text on them uses a fixed `onCategory: '#15272B'`, and the category summary bars keep a white track with that text in both.

No package or `app.json` change.

**Allowed files**
`src/**` except `src/data/**`, and `App.tsx` (only so the status bar follows the theme).

**Tests added or updated**
- `migrations.test.ts`: version 4 with data migrates to 5 with every row unchanged; fresh databases reach 5.
- Settings repository and store: defaults, persistence, invalid stored values.
- `weight` and `price` formatting for every format and currency, including the oz-to-lb carry; pack ordering; category grouping.
- Theme: both palettes have the same keys; a guard test fails if a component or screen imports a static palette.
- Component tests: the `⋮` button opens Settings; toggles and pickers write settings; grouped, compact, pinned and edit-mode rendering.

**Done when:** gating commands pass. Manual: check every screen in dark mode; change each setting, restart the app and confirm it persisted.

---

### Step 11 – Full backup and restore (US 4.2, 4.3)
**Goal:** A backup that moves everything, photos included, to another phone. Builds on Step 10 (the Settings screen and the `settings` table). No schema change.

**Screen:** add the **DATA** card to `SettingsScreen` with **Export full backup** and **Import full backup**, styled through the Step 10 theme.

**Packages** (`npx expo install`): `expo-sharing`, `expo-document-picker`, and `fflate` (pure JavaScript zip). All work in Expo Go. Read the versioned docs first (AGENTS.md).

**Format:** `BackQuest-backup-YYYY-MM-DD.zip`:
```
data.json                  { "format": "backquest-backup", "formatVersion": 1, "schemaVersion": 5,
                             "exportedAt": "...", "tables": { gear_items, packs, pack_items,
                             active_quest, journal_entries, settings } }
photos/gear/<file>         one entry per referenced photo, stored uncompressed
photos/journal/<file>
```
The quest catalog is bundled with the app, so there is no `sidequests` table; `active_quest` is the only quest state. Photo paths are already relative to `Paths.document`.

**Export:** `services/backupService.exportBackup()` reads all tables, streams the zip to `Paths.cache` through `FileHandle` (one photo in memory at a time), then calls `Sharing.shareAsync` with `mimeType: 'application/zip'`. A referenced photo that no longer exists is exported as `null` and counted in a message. The screen says the file contains photos and locations and is not encrypted.

**Import, in this order. Nothing on the phone changes before step 3.**
1. Pick with `getDocumentAsync` (cache copy). Unzip into `Paths.cache/restore/`. Accept only `data.json` and names matching `^photos/(gear|journal)/[A-Za-z0-9_-]+\.[A-Za-z0-9]{1,5}$`; anything else rejects the file (no path traversal).
2. Validate: `format`, `formatVersion === 1`, `schemaVersion <= SCHEMA_VERSION`, the expected tables and value types, every referenced photo present, enough free space. Then show a confirmation with the counts, stating that all data on this phone is replaced.
3. Copy the photos into `gear/` and `journal/` under **new unique names** and set each `photo_path` to the new one, so no existing file is overwritten.
4. In **one transaction**: delete all rows of the six tables, insert the backup rows with their original ids using fixed column lists (never column names taken from the file), then `PRAGMA foreign_key_check`. Any failure rolls back.
5. On success delete the photos that are no longer referenced and the staging folder, re-run store hydration and return to My Packs. On failure delete the files added in step 3 and the staging folder, and show an error.

A blocking progress overlay covers the app during export and import, so no other write runs.

**Allowed files**
`src/**` except `src/data/**`, `package.json`, `package-lock.json`, `app.json` (only an entry added by `expo install`).

**Tests added or updated**
- Backup: export then import into an empty database gives identical rows (apart from photo names) and identical photo bytes; replaces existing data; a corrupt zip, a newer `schemaVersion`, a missing photo, a `../` entry and a failing insert each leave the database and files as before.
- Component tests: export opens the share sheet; import asks for confirmation and shows errors.

**Done when:** gating commands pass. Manual: export on one phone, import on another (or after clearing Expo Go data) and compare gear, packs, check marks, journal photos and settings.

---

### Step 12 – Custom sidequests, pack tools, progress summary, app identity (US 2.5–2.7, 3.6, 3.7)
**Goal:** The last usability and visual changes before the release APK.

> **Intentional changes to earlier steps.** The quest pool becomes bundled plus custom; `Sidequest.theme` and `.place` become nullable and `days` any integer 1..30; the schema moves to version 6 and the backup format gains a table and a column.

#### A. Custom sidequests
1. Migration 6 (§4.3.5, `SCHEMA_VERSION = 6`), `storage/customQuestRepository.ts`, `store/customQuestStore.ts`, hydrated in `bootstrap` before quests and journal. A custom quest's id is `c-<row id>`; `theme` and `place` are null. `isSidequest` stays strict for the bundled JSON.
2. One lookup resolves a quest id over bundled and custom quests, **including deleted ones**, for the active quest, Complete quest, journal cards, detail, filters and `entryPlace`. The generator and the journal form's quest picker offer only quests that are not deleted.
3. `SidequestsScreen`: **+ Custom Sidequest** button, and a **My sidequests** list with edit and delete (delete asks first). Route `CustomQuestForm: { mode: 'create' } | { mode: 'edit'; questId: string }`.
4. Form, all required: title (≤ 80), mountain range (free text, with the catalog ranges as suggestions), region (filled in and fixed for a catalog range, otherwise picked), elevation (whole m, 1..9000), distance (km, 0.1..1000, `.` or `,`), duration (days, 1..30), difficulty, description (≤ 500).
5. The active quest cannot be deleted ("Abandon it first"). Deleting sets `deleted_at`.

#### B. Pack tools (`PackDetailScreen`)
6. **Duplicate** in the options menu: in one transaction, a new pack named `<name> (Copy)` (name shortened so the result is ≤ 80) with the same description, notes and gear, every item unpacked; then open it. Packs hold each gear item at most once, so there are no quantities to copy.
7. **Uncheck all**: shown when at least one item is packed; asks first, then sets every item of this pack to unpacked in one statement.
8. **Notes & reminders**: a card showing the pack's notes (≤ 500) or "Add notes"; tapping edits them in a modal with Save. Empty text stores `NULL`.

#### C. Progress summary (`JournalScreen`)
9. A compact card above the list: **Hikes** (journal entries linked to a sidequest; repeats count), **Distance** (sum of those quests' `distanceKm`, one decimal at most) and **Highest point** (largest `elevationM`). It ignores search and filters, excludes standalone entries, and is hidden when there are none.
   Quest elevation is the altitude of the destination, not metres climbed, so no "elevation gained" total is shown: adding altitudes would be wrong.

#### D. Backup compatibility
10. `custom_sidequests` and `packs.notes` are added to export, import and the confirmation counts. **Backups with `schemaVersion` 5 must still import**: the missing table is empty and missing notes are null. `formatVersion` stays 1.

#### E. App identity
11. `scripts/generate-icons.mjs` (Node built-ins only, no new package) draws a simple mountain-and-tent mark in the light teal/sage palette and writes `assets/icon.png` (1024², opaque), `assets/adaptive-icon.png` (1024², transparent, art inside the central 66 %) and `assets/splash-icon.png` (1024², transparent, art inside the central 66 %).
12. `app.json`: `name` "BackQuest"; `android.package` "com.backquest.app"; `android.adaptiveIcon` = `adaptive-icon.png` on a solid `backgroundColor` (remove `backgroundImage` and `monochromeImage`, which show the template art); the `expo-splash-screen` plugin gets `image`, `imageWidth` and `backgroundColor`. **Keep `slug`**: Expo Go stores data per project slug, so changing it would hide existing data. Delete the unused `android-icon-*.png` files. Read the versioned docs first.

No package changes.

**Allowed files**
`src/**` except `src/data/sidequests.json`, `app.json`, `assets/**`, `scripts/**`.

**Tests added or updated**
- `migrations.test.ts`: version 5 with data migrates to 6 with every row unchanged and `notes` null; fresh databases reach 6.
- Custom quest repository, store and validation; lookup of deleted quests; the generator includes custom and excludes deleted ones; the active quest cannot be deleted.
- Pack duplicate (items copied, all unpacked, long names, rollback on failure), uncheck all, notes.
- Progress totals: repeats, standalone entries, deleted custom quests, none.
- Backup: round trip with custom quests and notes; a schema 5 backup imports.
- Component tests for the form, the list actions, the pack screen actions and the summary card.
- Assets: each PNG exists with the stated size, and `app.json` points to them.

**Done when:** gating commands pass. Manual: export a backup first; then check the new features. Icon, app name and splash can only be checked in an installed build, not in Expo Go.

---

## 8. Test Strategy & Authoritative Local Commands

### 8.1 Authoritative commands
The `implementer` and `verifier` agents **must** run these from the repository root, in this order, before reporting any step complete. Both must exit with code 0.

| # | Purpose | Command |
|---|---|---|
| 1 | Typecheck | `npx tsc --noEmit` |
| 2 | Unit tests (non-watch CI mode) | `npm test` (runs `jest --ci`) |

Step 1 establishes both commands, so they work from Step 1 onward. `npm test` runs with no watch mode, and `--ci` makes missing snapshots fail instead of being written silently. The verifier must not accept "no tests found" as a pass.

### 8.2 What is tested automatically
| Layer | Approach |
|---|---|
| Pure logic (weights, validation, pack summary, picker, dates) | Direct unit tests, with the RNG injected |
| SQL schema, constraints, cascades, repositories | In-memory SQLite through the `Db` adapter (`better-sqlite3`), covering the real SQL and the real `CHECK` and `FOREIGN KEY` behavior |
| Stores | Run against the test DB through `__setDbForTests`. A "restart" is simulated by re-creating the store state and calling `hydrate()` |
| Device integrations (file system, picker, location) | `jest.mock` of the Expo modules. Services are thin and have injectable boundaries |
| Deprecated API usage | `noDeprecatedApis.test.ts` |
| UI rendering | Steps 1–6: `tsc` and the manual checklist. Step 7 adds component tests with `@testing-library/react-native`. Screen logic lives in tested stores and utilities |

### 8.3 Test DB harness
`src/__tests__/helpers/testDb.ts` returns a `Db` backed by `better-sqlite3` in `:memory:` mode. Each test creates a fresh instance, applies migrations, and calls `__setDbForTests`. If `better-sqlite3` cannot load under the `jest-expo` environment, add `/** @jest-environment node */` to the DB test files. If its native prebuild is unavailable on the CI platform, replace it with `sql.js` inside this single helper file (the only file affected).

### 8.4 Manual verification (non-gating)
Run on the Android emulator or Expo Go after each step. It is reported by the verifier as "manual, not run" if no device is available, and never blocks the automated gate. The checklist per step is in each step's **Done when**.

---

## 9. Verification Matrix (SPEC → Implementation → Tests)

| Story | Key acceptance criterion (SPEC) | Step | Implementation modules | Automated tests |
|---|---|---|---|---|
| **US 1.1** Add Gear Item | Name non-empty, weight > 0 in g or kg; optional brand, notes, photo; persists | 1, 2, 3 | `utils/validation.ts`, `storage/{gearRepository,photoStorage}.ts`, `store/gearStore.ts`, `screens/gear/GearFormScreen.tsx` | `utils/validation.test.ts`, `storage/{gearRepository,photoStorage}.test.ts`, `store/gearStore.test.ts` |
| **US 1.2** Weight Breakdown | Base/Consumable/Worn totals by category in g and kg, instant recalculation | 1, 3 | `utils/weight.ts`, `useWeightSummary`, `components/gear/{CategorySummaryCard,WeightSummaryCard,CategoryBreakdownList}.tsx` | `utils/weight.test.ts`, `store/gearStore.test.ts` |
| **US 1.3** Edit & Delete | Updates reach the Gear Locker and every pack immediately | 3, 4 | `gearStore.update/remove`, FK `ON DELETE CASCADE`, `packStore.dropGear` | `storage/{gearRepository,migrations,packRepository}.test.ts`, `store/packStore.test.ts`, `utils/packSummary.test.ts` |
| **US 2.1** Manage Packs | Create, view, edit, switch, delete packs; cards show count, total, base, category bar | 4 | `storage/packRepository.ts`, `store/{packStore,packSelectors}.ts`, `screens/packs/{PacksList,PackForm,PackDetail}Screen.tsx` | `storage/packRepository.test.ts`, `store/packStore.test.ts`, `utils/packSummary.test.ts` |
| **US 2.2** Select Gear for a Pack | Toggle which gear items belong to each pack | 4 | `store/packStore.ts`, `screens/packs/SelectGearScreen.tsx` | `storage/packRepository.test.ts`, `store/packStore.test.ts` |
| **US 2.3** Check-off | Live packed count and weight vs planned, persisted per pack | 4 | `utils/packSummary.ts`, `components/packs/{ChecklistRow,PackProgressBar}.tsx`, `screens/packs/PackDetailScreen.tsx` | `utils/packSummary.test.ts`, `store/packStore.test.ts` |
| **US 3.1** Generate & Reroll | Random title and description, reroll differs, one active quest | 5 | `data/sidequests.*`, `utils/questPicker.ts`, `storage/questRepository.ts`, `store/questStore.ts`, `screens/quests/SidequestsScreen.tsx` | `data/sidequestsData.test.ts`, `utils/questPicker.test.ts`, `storage/questRepository.test.ts`, `store/questStore.test.ts` |
| **US 3.2** Complete with Photo | Camera or gallery, date/time, optional GPS, saved entry; GPS denial does not block | 3, 6 | `services/{imageService,locationService,completeQuestService}.ts`, `storage/{photoStorage,journalRepository}.ts`, `screens/quests/CompleteQuestScreen.tsx` | `services/{locationService,completeQuestService}.test.ts`, `storage/{photoStorage,journalRepository}.test.ts` |
| **US 3.3** View Photo Journal | Chronological cards (thumbnail, title, date, optional coordinates) that persist | 6 | `store/journalStore.ts`, `screens/journal/{JournalScreen,JournalDetailScreen}.tsx`, `components/journal/JournalCard.tsx` | `store/journalStore.test.ts`, `storage/journalRepository.test.ts` (ordering, persistence) |
| **US 1.4** Search & Filter Gear | Search name/brand/notes, category and weight-type pills, category colors | 7 | `utils/search.ts`, `components/common/{SearchBar,FilterChips}.tsx`, `theme/colors.ts`, `GearLockerScreen` | `utils/search.test.ts`, component tests |
| **US 2.4** Search Packs | Real-time search by name or description | 7 | `utils/search.ts`, `PacksListScreen` | `utils/search.test.ts` |
| **US 3.4** Add, Edit & Delete Entries | Pre-filled form, photo replace/remove, delete with confirm, data survives migration | 7 | `storage/{migrations,journalRepository}.ts`, `journalStore`, `JournalFormScreen` | `storage/{migrations,journalRepository}.test.ts`, `store/journalStore.test.ts`, component tests |
| **US 3.5** Search & Filter Journal | Title, range/region, notes; kind, range and pack filters | 7 | `utils/journalFilter.ts`, `JournalScreen` | `utils/journalFilter.test.ts` |
| **US 1.1 / 2.2 / 3.2** Step 8 additions | `Backpack` category, gear filters while packing, pack on quest completion | 8 | `constants/gear.ts`, `storage/migrations.ts`, `SelectGearScreen`, `PackPicker`, `completeQuestService` | `storage/migrations.test.ts`, `services/completeQuestService.test.ts`, component tests |
| **US 1.5** Gear Price & Value | Optional EUR price, no negatives, shown on cards and rows, gear and pack totals, data kept | 9 | `utils/price.ts`, `storage/{migrations,gearRepository}.ts`, `GearFormScreen`, `GearLockerScreen`, `PackDetailScreen` | `utils/price.test.ts`, `storage/migrations.test.ts`, component tests |
| **US 4.1** Settings | `⋮` entry, persisted preferences, dark mode | 10 | `settingsRepository`, `settingsStore`, `SettingsScreen`, `theme/colors.ts` | settings, formatting and component tests |
| **US 4.2 / 4.3** Backup & Restore | One file with all data and photos; safe replace | 11 | `backupService`, `storage/` | backup round-trip and failure tests |
| **US 3.6** Custom Sidequests | Create, edit, delete; bundled ones protected; history kept | 12 | `customQuestRepository`, `customQuestStore`, `SidequestsScreen` | repository, store and component tests |
| **US 2.5 – 2.7** Pack tools | Duplicate, uncheck all, notes | 12 | `packRepository`, `PackDetailScreen` | pack repository and component tests |
| **US 3.7** Progress Summary | Hikes, distance, highest point | 12 | `JournalScreen` | totals and component tests |
| Cross-cutting: Offline-first, modern Expo APIs | No network use; no deprecated APIs | 1–6 | whole codebase | `noDeprecatedApis.test.ts`; manual airplane-mode run (Step 6) |

---

## 10. Known Risks & Trade-offs

| # | Risk / trade-off | Mitigation / decision |
|---|---|---|
| 1 | **Workflow assumptions.** This design assumes `/implement DESIGN.md <n>` needs `./SPEC.md` and `./DESIGN.md` at the root, the six content sections above, numbered steps 1–6, and `tsc` plus `npm test` as gates. If `SKILL.md` or `verifier.md` require other heading names or commands, adjust the headings and §8.1 only. The architecture is unaffected. | Keep §0 and §8.1 as the single place that encodes workflow rules. |
| 2 | **Expo SDK API drift.** `expo-sqlite`, `expo-file-system`, and `expo-image-picker` changed their APIs across recent SDKs. | The version is pinned in Step 1. Step 1's static-scan test (§2.3) fails on legacy usage. File-system calls are confined to `photoStorage.ts` and DB calls to the `Db` seam. Verify `getPendingResultAsync` and the `File.copy` signature against the installed typings in Step 6. |
| 3 | **`expo-sqlite` transaction isolation.** `withTransactionAsync` does not isolate against other concurrent queries on the same connection. | All writes are triggered from awaited UI actions, the Save button is disabled while saving, and no background writers exist. Revisit with `withExclusiveTransactionAsync` if concurrency is ever added. |
| 4 | **Test DB engine differs from the device engine** (`better-sqlite3` vs the Android SQLite bundled with Expo). | Only standard SQL features are used (`CHECK`, FK, `INSERT OR IGNORE`, `PRAGMA user_version`). The manual emulator check in Step 6 covers real-device behavior. |
| 5 | **`better-sqlite3` native build or Jest environment problems.** | Fallback is `sql.js` or a per-file `@jest-environment node` docblock, both limited to the test helper (§8.3). |
| 6 | **No UI-level automated tests.** | Deliberate: it avoids extra dependencies. Logic is kept out of components, and manual checks are listed per step. |
| 7 | **Integer-gram weights.** Decimal grams (e.g. `12.5`) are rejected. | Keeps sums exact. Trivial to relax later with a new migration. |
| 8 | **Scope changed after Step 1** (multi-pack, new gear fields). | Step 2 updates the Step 1 types on purpose. No data migration is needed because no schema had been created. |
| 14 | **Quest catalog accuracy.** Distances are estimates, a few elevations are weakly sourced, and trail closures and overnight rules change. | The UI marks distance as approximate and tells the hiker to check closures and rules. The data is one JSON file, easy to correct. |
| 9 | **Migration 2 rebuilds the journal table** on phones that already hold entries. | One transaction, so a failure leaves version 1 intact; tested with existing rows. |
| 10 | **Large camera photos in list views.** | Pick quality is 0.7 and Android downsamples to view size. A thumbnail pipeline is a post-v1 optimization. |
| 11 | **Orphaned photo files** after a crash between copy and insert. | The rollback in `completeQuestService` handles caught errors. An optional startup sweep is deferred to post-v1. |
| 12 | **Placeholders replaced across steps** (e.g. `GearLockerScreen` is created in Step 2 and filled in Step 3). | Every such file is listed under both steps' Allowed files, so the verifier sees the re-touch as in-scope. |
| 13 | **`app.json` and `package.json` are touched in several steps.** | Each step lists exactly which dependency or plugin it may add. The verifier checks the diff against that list. |