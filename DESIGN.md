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
| Invocation | `/implement DESIGN.md <step>` where `<step>` ∈ `1…6` |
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
| Epic 1 – Gear Log | US 1.1, 1.2, 1.3 | Gear CRUD, weight totals by classification and category |
| Epic 2 – Packing Checklist | US 2.1, 2.2 | Select gear for the active trip, check-off with live Packed vs Planned weight |
| Epic 3 – Sidequests & Journal | US 3.1, 3.2, 3.3 | Random quest generator with reroll, photo completion with date/time and optional GPS, chronological photo journal |

### 1.3 Constraints carried from SPEC §4
Android only (Expo Go / emulator) · TypeScript strict · English UI and code · metric units (g / kg) · **100% of core features work with no network**.

### 1.4 Out of scope (SPEC §5)
Accounts and cloud sync · maps and navigation · social sharing · gear cost tracking. Also not built in v1 (not required by SPEC): editing or deleting journal entries, multiple trips, and a quest-history screen.

### 1.5 Resolved decisions inherited from SPEC §6
1. Quests come from a bundled JSON pool of ≥ 20 entries (24 planned).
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

### 2.2 Dependency installation by step
Dependencies are installed in the step that first needs them, so each diff of `package.json` and `package-lock.json` is attributable.

| Step | Packages added |
|---|---|
| 1 | *(from scaffold: `expo`, `react`, `react-native`)* · dev: `typescript`, `@types/react`, `jest`, `jest-expo`, `@types/jest` |
| 2 | `expo-sqlite`, `expo-splash-screen`, `@react-navigation/native`, `@react-navigation/bottom-tabs`, `@react-navigation/native-stack`, `react-native-screens`, `react-native-safe-area-context` · dev: `better-sqlite3`, `@types/better-sqlite3` |
| 3 | `zustand` |
| 4 | *(none)* |
| 5 | *(none)* |
| 6 | `expo-file-system`, `expo-image-picker`, `expo-location` |

`@expo/vector-icons` (tab icons) ships with Expo and needs no install.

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
├── .gitignore                          # [1]
├── package.json                        # [1] (+2 +3 +6) – scripts: "test": "jest --ci", "typecheck": "tsc --noEmit"
├── package-lock.json                   # [1] (+2 +3 +6)
├── app.json                            # [1] (+2 +6) – plugins/permissions added only in the step that needs them
├── babel.config.js                     # [1]
├── tsconfig.json                       # [1] – extends expo base, strict, resolveJsonModule, paths "@/*" → "src/*"
├── index.ts                            # [1] (scaffold entry)
├── App.tsx                             # [1] (+2)
├── assets/                             # [1] (scaffold default icons/splash)
└── src/
    ├── types/
    │   ├── gear.ts                     # [1]
    │   ├── trip.ts                     # [1]
    │   ├── sidequest.ts                # [1]
    │   ├── journal.ts                  # [1]
    │   ├── weight.ts                   # [1]
    │   ├── navigation.ts               # [2]
    │   └── index.ts                    # [1]
    ├── constants/
    │   ├── gear.ts                     # [1]
    │   └── limits.ts                   # [1]
    ├── utils/
    │   ├── weight.ts                   # [1]
    │   ├── validation.ts               # [1]
    │   ├── date.ts                     # [1]
    │   ├── loadout.ts                  # [4]
    │   └── questPicker.ts              # [5]
    ├── data/
    │   ├── sidequests.json             # [5]
    │   └── sidequests.ts               # [5]
    ├── storage/                        # ONLY place that touches SQLite / the file system
    │   ├── types.ts                    # [2]  Db interface
    │   ├── database.ts                 # [2]  openDatabaseAsync singleton + PRAGMAs + migrate + seed
    │   ├── migrations.ts               # [2]  schema v1 (ALL tables)
    │   ├── gearRepository.ts           # [3]
    │   ├── tripRepository.ts           # [4]
    │   ├── questRepository.ts          # [5]
    │   ├── journalRepository.ts        # [6]
    │   └── photoStorage.ts             # [6]
    ├── store/
    │   ├── bootstrap.ts                # [2] (+3 +4 +5 +6)  hydrateAll()
    │   ├── gearStore.ts                # [3] (+4)
    │   ├── tripStore.ts                # [4]
    │   ├── tripSelectors.ts            # [4]  useTripLoadout()
    │   ├── questStore.ts               # [5]
    │   └── journalStore.ts             # [6]
    ├── services/
    │   ├── imageService.ts             # [6]
    │   ├── locationService.ts          # [6]
    │   └── completeQuestService.ts     # [6]
    ├── navigation/
    │   ├── RootNavigator.tsx           # [2] (+3 +4 +6)
    │   └── TabNavigator.tsx            # [2]
    ├── screens/
    │   ├── gear/GearLogScreen.tsx      # [2] placeholder (+3)
    │   ├── gear/GearFormScreen.tsx     # [3]
    │   ├── trip/TripPackScreen.tsx     # [2] placeholder (+4)
    │   ├── trip/SelectGearScreen.tsx   # [4]
    │   ├── quests/SidequestsScreen.tsx # [2] placeholder (+5 +6)
    │   ├── quests/CompleteQuestScreen.tsx # [6]
    │   ├── journal/JournalScreen.tsx   # [2] placeholder (+6)
    │   └── journal/JournalDetailScreen.tsx # [6]
    ├── components/
    │   ├── common/                     # [2] Screen, ErrorState · [3] Button, TextField, OptionPicker, EmptyState, ConfirmDialog, SectionHeader
    │   ├── gear/                       # [3] GearListItem, WeightSummaryCard, CategoryBreakdownList
    │   ├── trip/                       # [4] ChecklistRow, PackProgressBar
    │   ├── quests/                     # [5] QuestCard
    │   └── journal/                    # [6] JournalCard
    ├── theme/                          # [2] colors.ts, spacing.ts, typography.ts
    └── __tests__/
        ├── helpers/testDb.ts           # [2]
        ├── noDeprecatedApis.test.ts    # [1]
        ├── utils/                      # weight [1], validation [1], date [1], loadout [4], questPicker [5]
        ├── storage/                    # migrations [2], gearRepository [3], tripRepository [4], questRepository [5], journalRepository [6], photoStorage [6]
        ├── store/                      # gearStore [3], tripStore [4], questStore [5], journalStore [6]
        ├── data/sidequestsData.test.ts # [5]
        └── services/                   # locationService [6], completeQuestService [6]
```

**Dependency rule.** `screens → components, store, utils` · `store → storage, utils` · `services → storage, expo-*` · `storage → types` · `utils → types`. Screens never import from `storage/`.

---

## 4. Data Model

### 4.1 Conventions
- Weights are **integer grams** (kg is derived for display only).
- Timestamps are ISO-8601 UTC strings.
- User-data IDs are SQLite `INTEGER PRIMARY KEY AUTOINCREMENT` (TS type `number`). Quest IDs are stable strings (`"q-001"`).
- Enum values come from `as const` arrays, so TS unions and SQL `CHECK` lists cannot drift.

### 4.2 TypeScript interfaces (exact)

```ts
// src/constants/gear.ts
export const GEAR_CATEGORIES = [
  'Shelter', 'Sleep System', 'Cooking', 'Clothing', 'Electronics', 'Other',
] as const;
export const WEIGHT_CLASSES = ['Base Weight', 'Consumable', 'Worn'] as const;
```

```ts
// src/constants/limits.ts
export const MAX_NAME_LENGTH = 80;
export const MAX_WEIGHT_GRAMS = 100_000;   // 100 kg sanity cap
export const MAX_NOTE_LENGTH = 500;
export const PHOTO_QUALITY = 0.7;
export const LOCATION_TIMEOUT_MS = 5_000;
```

```ts
// src/types/gear.ts
import { GEAR_CATEGORIES, WEIGHT_CLASSES } from '@/constants/gear';

export type GearCategory = (typeof GEAR_CATEGORIES)[number];
export type WeightClass = (typeof WEIGHT_CLASSES)[number];

export interface GearItem {
  id: number;
  name: string;               // trimmed, 1..MAX_NAME_LENGTH
  category: GearCategory;
  weightGrams: number;        // integer, 1..MAX_WEIGHT_GRAMS
  weightClass: WeightClass;
  createdAt: string;          // ISO UTC
  updatedAt: string;          // ISO UTC
}

export type GearInput = Pick<GearItem, 'name' | 'category' | 'weightGrams' | 'weightClass'>;

export interface GearFormValues {          // raw form state (weight is text)
  name: string;
  category: GearCategory;
  weightText: string;
  weightClass: WeightClass;
}
export type GearFormErrors = Partial<Record<'name' | 'weight', string>>;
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
// src/types/trip.ts
import type { GearItem } from './gear';

export interface Trip {
  id: number;
  name: string;               // default "My Trip"
  isActive: boolean;          // v1: exactly one active trip
  createdAt: string;
}

/** Membership of a gear item in a trip. Weight is NOT stored here. */
export interface TripChecklistItem {
  id: number;
  tripId: number;
  gearItemId: number;         // FK → gear_items.id ON DELETE CASCADE
  isPacked: boolean;
  addedAt: string;
}

/** Join view model (never persisted). */
export interface TripLoadoutRow extends TripChecklistItem {
  gear: GearItem;
}

export interface TripLoadoutSummary {
  rows: TripLoadoutRow[];     // orphan rows (no matching gear) excluded
  totalCount: number;
  packedCount: number;
  plannedGrams: number;       // Σ gear.weightGrams over rows
  packedGrams: number;        // Σ gear.weightGrams over rows where isPacked
}
```

```ts
// src/types/sidequest.ts
export type QuestDifficulty = 'Easy' | 'Medium' | 'Hard';
export type QuestTheme =
  | 'Nature' | 'Photography' | 'Mindfulness' | 'Fitness' | 'Exploration' | 'Camp Life';

/** Static entry bundled in src/data/sidequests.json. Never written to SQLite. */
export interface Sidequest {
  id: string;                 // "q-001" … "q-024", unique
  title: string;
  description: string;
  theme: QuestTheme;
  difficulty: QuestDifficulty;
}

/** The single accepted quest (persisted). */
export interface ActiveQuest {
  sidequestId: string;
  acceptedAt: string;         // ISO UTC
}
```

```ts
// src/types/journal.ts
export interface JournalEntry {
  id: number;
  sidequestId: string;
  questTitle: string;         // snapshot at completion
  questDescription: string;   // snapshot at completion
  photoPath: string;          // RELATIVE to Paths.document, e.g. "journal/1752485531000-a3f9.jpg"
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
  SelectGear: undefined;
  CompleteQuest: { sidequestId: string };
  JournalDetail: { entryId: number };
};
export type TabParamList = {
  GearLog: undefined; TripPack: undefined; Sidequests: undefined; Journal: undefined;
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

Database file: `backquest.db`. Versioning uses `PRAGMA user_version` (0 → 1). Later steps add **no** migrations, which keeps their diffs free of schema churn.

```sql
-- per-connection (executed in database.ts right after openDatabaseAsync)
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- migration 1
CREATE TABLE gear_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  category      TEXT    NOT NULL CHECK (category IN
                  ('Shelter','Sleep System','Cooking','Clothing','Electronics','Other')),
  weight_grams  INTEGER NOT NULL CHECK (weight_grams > 0),
  weight_class  TEXT    NOT NULL CHECK (weight_class IN ('Base Weight','Consumable','Worn')),
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL
);

CREATE TABLE trips (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL DEFAULT 'My Trip',
  is_active   INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at  TEXT    NOT NULL
);

CREATE TABLE trip_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  trip_id       INTEGER NOT NULL REFERENCES trips(id)      ON DELETE CASCADE,
  gear_item_id  INTEGER NOT NULL REFERENCES gear_items(id) ON DELETE CASCADE,
  is_packed     INTEGER NOT NULL DEFAULT 0 CHECK (is_packed IN (0,1)),
  added_at      TEXT    NOT NULL,
  UNIQUE (trip_id, gear_item_id)
);
CREATE INDEX idx_trip_items_trip ON trip_items(trip_id);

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

Seed (in `database.ts`, idempotent): if `trips` is empty, insert one row `('My Trip', 1, now)`.

### 4.4 Schema rationale
- `trip_items` stores **no weight**. Weights are joined from `gear_items` at read time, so edits propagate to the trip automatically (US 1.3).
- `ON DELETE CASCADE` on `gear_item_id` removes deleted gear from the loadout atomically.
- `UNIQUE(trip_id, gear_item_id)` prevents duplicate loadout rows.
- Journal rows snapshot the quest title and description, so a later change to the bundled pool cannot rewrite history.
- `photo_path` is relative to `Paths.document`, because absolute URIs can change between installs or restores.

### 4.5 File storage layout
```
<Paths.document>/journal/<Date.now()>-<4 hex>.<ext>     # ext from the picked asset, default "jpg"
```

---

## 5. Navigation & Screen Architecture

```
RootNavigator (native stack)
├── Tabs (bottom tabs, initial)
│   ├── Gear Log     → GearLogScreen
│   ├── Trip Pack    → TripPackScreen
│   ├── Sidequests   → SidequestsScreen
│   └── Journal      → JournalScreen
└── GearForm · SelectGear · CompleteQuest · JournalDetail   (pushed, tab bar hidden)
```

| Screen | Responsibility | Reads | Writes via |
|---|---|---|---|
| GearLog | Weight summary card (Base / Consumable / Worn / Total in g and kg), per-category breakdown, items grouped by category, "Add" action | `gearStore` | – |
| GearForm | Create/edit with inline validation; delete (edit mode) behind a confirm | `gearStore` | `gearStore.add/update/remove` |
| TripPack | Header "Packed X/Y · packed g / planned g", progress bar, checklist rows | `useTripLoadout()` | `tripStore.togglePacked` |
| SelectGear | Switch per gear item to add or remove it from the trip | `gearStore`, `tripStore` | `tripStore.setItemInTrip` |
| Sidequests | Generate, Reroll, Accept, active quest card with Complete and Abandon | `questStore` | `questStore.*` |
| CompleteQuest | Camera/gallery source, photo preview, optional note, GPS status line, Save | `questStore` | `completeQuestService.completeQuest` |
| Journal | Newest-first cards (thumbnail, title, date, optional coordinates) | `journalStore` | – |
| JournalDetail | Full photo, description, timestamp, coordinates, note | `journalStore` | – |

**Cross-screen data flow**
1. *Gear edit:* `GearForm → gearStore.update → SQLite → store state`. GearLog totals and TripPack Planned/Packed weights both derive from `gearStore.items`, so they update on the next render.
2. *Gear delete:* `gearStore.remove → DELETE (cascades trip_items) → tripStore.dropGear(id)`.
3. *Quest completion:* `Sidequests → CompleteQuest → completeQuestService → photoStorage + journalRepository (transaction) → questStore.clearActive + journalStore.prepend → Journal`.

UX rules: destructive actions use a confirm dialog; lists have empty states; weights display as `2,350 g (2.35 kg)` for totals and `850 g` per item.

---

## 6. State Management & Offline Persistence Strategy

### 6.1 Layers and database access
```
Screen → Zustand store → Repository (storage/*) → Db (expo-sqlite) / photoStorage (expo-file-system)
```
- `database.ts` exposes `getDb(): Db` backed by **one** `await openDatabaseAsync('backquest.db')` connection. It also exposes `initDatabase()` (open, PRAGMAs, migrate, seed) and `__setDbForTests(db: Db)`.
- Repositories always obtain the connection through `getDb()`, so tests inject the in-memory adapter.
- If `SQLiteDatabase` is not structurally assignable to `Db` under the pinned SDK typings, `database.ts` wraps it in a thin adapter. No other file changes.

### 6.2 Write-through (not optimistic)
Validate, then `await` the repository write, then update store state from the persisted result. On failure, state is left unchanged and the store sets `lastError`. The UI never shows data that is not on disk.

### 6.3 Bootstrap
`App.tsx`: `SplashScreen.preventAutoHideAsync()` → `initDatabase()` → `hydrateAll()` → `SplashScreen.hideAsync()` → render `RootNavigator`. On failure it renders `ErrorState` with a Retry button.

### 6.4 Derived data
- `computeWeightSummary(items)` (pure) feeds `useWeightSummary()` (exported from `gearStore.ts`).
- `selectTripLoadout(rows, gearItems)` (pure, `utils/loadout.ts`) feeds `useTripLoadout()` (in `tripSelectors.ts`). It ignores orphan rows.
- `gearStore` calls `tripStore.getState().dropGear(id)` after a successful delete. `tripStore` never imports `gearStore`, which avoids an import cycle.

### 6.5 Sidequests
`pickRandomQuest(pool, excludeIds, rng = Math.random)` is pure and takes an injectable RNG for deterministic tests. Generate uses `excludeIds = []`. Reroll uses `[candidate.id]`, so the result differs from the candidate whenever the pool has more than one quest. The candidate is in-memory only. Accept persists `active_quest`. While a quest is active, the generator is hidden.

### 6.6 Photo persistence (Android-safe, modern `expo-file-system`)
`photoStorage.ts` is the only module importing `expo-file-system`:

| Function | Implementation notes |
|---|---|
| `ensureJournalDir()` | `new Directory(Paths.document, 'journal').create({ idempotent: true, intermediates: true })` |
| `importPhoto(sourceUri, ext?)` | `new File(sourceUri).copy(new File(Paths.document, 'journal', name))`, then assert `dest.exists && dest.size > 0`, and return the **relative** path `journal/<name>` |
| `resolvePhotoUri(rel)` | `new File(Paths.document, rel).uri` |
| `deletePhoto(rel)` | Delete if it exists, and never throw |
| `deleteQuietly(uri)` | Best-effort delete of the picker's cache file |

Save ordering in `completeQuestService.completeQuest()`:
1. `importPhoto` copies the file into persistent storage.
2. `journalRepository.insertEntryAndClearActiveQuest` runs one `withTransactionAsync` that inserts the journal row and deletes `active_quest`.
3. If step 2 throws, `deletePhoto` removes the copied file and the error is rethrown. The active quest remains.
4. On success, best-effort delete of the cache original.

Android safeguards:
- **Process death during camera capture:** `imageService.recoverPendingPhoto()` calls `ImagePicker.getPendingResultAsync()` on `CompleteQuest` mount.
- **Lazy permissions:** the camera permission is requested only when "Take photo" is tapped. If denied, the UI offers the gallery. The gallery path needs no storage permission.
- **GPS:** `locationService.getCoordsOrNull()` never throws. If permission is denied it returns `null`, and it does not re-prompt when `canAskAgain === false`. Otherwise it tries `getLastKnownPositionAsync()` and then `getCurrentPositionAsync({ accuracy: Balanced })` raced against `LOCATION_TIMEOUT_MS`.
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

### Step 2 – Storage foundation & navigation shell
**Goal:** Open and migrate the database, define the `Db` abstraction and test harness, and render four working tabs with placeholder screens. No feature logic.

**Actions**
1. `npx expo install expo-sqlite expo-splash-screen @react-navigation/native @react-navigation/bottom-tabs @react-navigation/native-stack react-native-screens react-native-safe-area-context`, then install dev deps `better-sqlite3 @types/better-sqlite3`.
2. `storage/types.ts` (the `Db` interface from §4.2), `storage/migrations.ts` (v1 SQL from §4.3), and `storage/database.ts` (`initDatabase`, `getDb`, `__setDbForTests`, default-trip seed).
3. `src/__tests__/helpers/testDb.ts`: `createTestDb(): Db`, an in-memory `better-sqlite3` adapter that applies `PRAGMA foreign_keys = ON`, implements the five `Db` methods, and implements `withTransactionAsync` with `BEGIN`/`COMMIT`/`ROLLBACK`.
4. Navigation: `types/navigation.ts`, `RootNavigator.tsx` (registers only `Tabs`), `TabNavigator.tsx` (4 tabs with `@expo/vector-icons`). Four placeholder screens render a centered title. `theme/*` and `components/common/{Screen,ErrorState}.tsx`.
5. `store/bootstrap.ts` exports `bootstrap()` (currently `initDatabase()` only). `App.tsx` implements the §6.3 splash/bootstrap/error flow.
6. `app.json`: add the `expo-sqlite` plugin.

**Allowed files**
`package.json`, `package-lock.json`, `app.json`, `App.tsx`, `src/storage/{types,database,migrations}.ts`, `src/store/bootstrap.ts`, `src/types/navigation.ts`, `src/navigation/{RootNavigator,TabNavigator}.tsx`, `src/screens/gear/GearLogScreen.tsx`, `src/screens/trip/TripPackScreen.tsx`, `src/screens/quests/SidequestsScreen.tsx`, `src/screens/journal/JournalScreen.tsx`, `src/theme/{colors,spacing,typography}.ts`, `src/components/common/{Screen,ErrorState}.tsx`, `src/__tests__/helpers/testDb.ts`, `src/__tests__/storage/migrations.test.ts`.

**Tests added** (`migrations.test.ts`, via `createTestDb`)
- Fresh DB migrates to `user_version = 1`, and all five tables exist.
- Running the migration twice is a no-op.
- `CHECK` constraints reject: weight ≤ 0, an invalid category, an invalid weight class, a second `active_quest` row (`id ≠ 1`), and a journal row with latitude but no longitude.
- Foreign-key cascade: deleting a `gear_items` row removes its `trip_items` rows.
- The seed creates exactly one active trip and does not duplicate it on a second `initDatabase`.

**Done when:** gating commands pass. The app launches to four tabs and relaunching does not re-run migrations (manual).

---

### Step 3 – Epic 1: Gear Log (US 1.1, 1.2, 1.3)
**Goal:** Complete Gear CRUD with live weight breakdown.

**Actions**
1. `npx expo install zustand`.
2. `gearRepository.ts`: `listGear`, `createGear(input)`, `updateGear(id, input)`, `deleteGear(id)`, with row↔model mapping, ISO timestamps, and ordering by `category, name`.
3. `gearStore.ts`: `items`, `lastError`, `hydrate`, `add`, `update`, `remove` (write-through), plus `useWeightSummary()`.
4. UI: `GearLogScreen` (summary card, breakdown, grouped list, add action, empty state), `GearFormScreen` (create/edit/delete with confirm, inline errors), and the listed components. Register `GearForm` in `RootNavigator`.
5. `bootstrap.ts` also hydrates `gearStore`.

**Allowed files**
`package.json`, `package-lock.json`, `src/storage/gearRepository.ts`, `src/store/{gearStore,bootstrap}.ts`, `src/navigation/RootNavigator.tsx`, `src/screens/gear/{GearLogScreen,GearFormScreen}.tsx`, `src/components/common/{Button,TextField,OptionPicker,EmptyState,ConfirmDialog,SectionHeader}.tsx`, `src/components/gear/{GearListItem,WeightSummaryCard,CategoryBreakdownList}.tsx`, `src/__tests__/storage/gearRepository.test.ts`, `src/__tests__/store/gearStore.test.ts`.

**Tests added**
- `gearRepository.test.ts`: create returns an id and timestamps. List returns inserted items after re-reading (persistence). Update changes fields and `updatedAt`. Delete removes the row. Invalid data surfaces a DB error.
- `gearStore.test.ts` (with `__setDbForTests`): `add` appends the persisted item. `update` and `remove` update state. A failed write leaves state unchanged and sets `lastError`. A new store `hydrate()` after writes returns the same items (restart simulation). `useWeightSummary` recalculation is exercised through `computeWeightSummary(store.getState().items)` after add, update, and remove.

**Done when:** gating commands pass. Manual: add, edit, and delete gear; totals change instantly; items survive an app restart.

---

### Step 4 – Epic 2: Packing Checklist (US 2.1, 2.2)
**Goal:** Trip loadout selection, check-off, live Packed vs Planned, and closing the cross-epic US 1.3 requirement.

**Actions**
1. `utils/loadout.ts`: `selectTripLoadout(rows, gearItems): TripLoadoutSummary`.
2. `tripRepository.ts`: `getActiveTrip`, `listTripItems(tripId)`, `addItem(tripId, gearId)` (idempotent via `INSERT OR IGNORE`), `removeItem`, `setPacked(tripId, gearId, packed)`.
3. `tripStore.ts`: `trip`, `rows`, `hydrate`, `setItemInTrip`, `togglePacked`, `dropGear`. `tripSelectors.ts`: `useTripLoadout()`.
4. Modify `gearStore.remove` to call `tripStore.getState().dropGear(id)` after the DB delete succeeds.
5. UI: `TripPackScreen`, `SelectGearScreen`, `ChecklistRow`, `PackProgressBar`. Register `SelectGear`. `bootstrap.ts` hydrates `tripStore`.

**Allowed files**
`src/utils/loadout.ts`, `src/storage/tripRepository.ts`, `src/store/{tripStore,tripSelectors,gearStore,bootstrap}.ts`, `src/navigation/RootNavigator.tsx`, `src/screens/trip/{TripPackScreen,SelectGearScreen}.tsx`, `src/components/trip/{ChecklistRow,PackProgressBar}.tsx`, `src/__tests__/utils/loadout.test.ts`, `src/__tests__/storage/tripRepository.test.ts`, `src/__tests__/store/tripStore.test.ts`.

**Tests added**
- `loadout.test.ts`: planned and packed grams and counts are correct. Orphan rows are ignored. An empty loadout gives zeros. Changing a gear weight in the input changes planned and packed totals.
- `tripRepository.test.ts`: add is idempotent (no duplicate). `setPacked` persists. Deleting the gear item through `gearRepository.deleteGear` cascades to `trip_items`.
- `tripStore.test.ts`: `setItemInTrip` on and off. `togglePacked` updates the state, and a fresh `hydrate()` returns the persisted state (restart simulation). After `gearStore.remove(id)`, the row disappears from `tripStore.rows` and from the selector result.

**Done when:** gating commands pass. Manual: toggle items into the trip, check items off, and see Packed vs Planned update live; edit a gear weight and see the trip totals follow; delete in-trip gear and see it vanish.

---

### Step 5 – Epic 3 (part 1): Sidequest generator (US 3.1)
**Goal:** Bundled quest pool, generate and reroll, accept one active quest, and persist it.

**Actions**
1. `data/sidequests.json`: **24** quests (`q-001`…`q-024`) across the six themes. `data/sidequests.ts`: typed export `SIDEQUEST_POOL: Sidequest[]` with a runtime guard.
2. `utils/questPicker.ts`: `pickRandomQuest(pool, excludeIds, rng?)`.
3. `questRepository.ts`: `getActiveQuest`, `setActiveQuest(sidequestId, acceptedAt)` (upsert on `id = 1`), `clearActiveQuest`.
4. `questStore.ts`: `candidate`, `active`, `hydrate`, `generate`, `reroll`, `accept`, `abandon`, `clearActive` (store-only clear used after completion in Step 6).
5. UI: `SidequestsScreen` (Generate / Reroll / Accept / active card with Complete and Abandon) and `QuestCard`. The Complete button is rendered but disabled in this step. `bootstrap.ts` hydrates `questStore`.

**Allowed files**
`src/data/{sidequests.json,sidequests.ts}`, `src/utils/questPicker.ts`, `src/storage/questRepository.ts`, `src/store/{questStore,bootstrap}.ts`, `src/screens/quests/SidequestsScreen.tsx`, `src/components/quests/QuestCard.tsx`, `src/__tests__/utils/questPicker.test.ts`, `src/__tests__/data/sidequestsData.test.ts`, `src/__tests__/storage/questRepository.test.ts`, `src/__tests__/store/questStore.test.ts`.

**Tests added**
- `sidequestsData.test.ts`: pool length ≥ 20, unique IDs, non-empty title and description, and valid `theme` and `difficulty`.
- `questPicker.test.ts`: returns an element of the pool. Never returns an excluded ID (checked across all RNG outputs 0…1). A single-quest pool does not hang and returns that quest. An empty pool returns `null`.
- `questRepository.test.ts`: set, get, and clear. A second `setActiveQuest` replaces the first (still one row).
- `questStore.test.ts`: `reroll` always differs from the previous candidate. `accept` persists, and a fresh `hydrate()` restores the active quest. `generate` is a no-op while a quest is active. `abandon` clears both store and DB.

**Done when:** gating commands pass. Manual: generate, reroll, accept, restart the app, and the quest is still active.

---

### Step 6 – Epic 3 (part 2): Photo completion & Journal (US 3.2, 3.3) + final acceptance
**Goal:** Complete a quest with a camera or gallery photo, persist it safely, and browse the journal.

**Actions**
1. `npx expo install expo-file-system expo-image-picker expo-location`. In `app.json`, add the `expo-image-picker` and `expo-location` plugins and the Android permissions from the earlier design (`CAMERA`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`).
2. `photoStorage.ts` (modern `File`/`Directory`/`Paths`, see §6.6).
3. `imageService.ts`: `pickFromCamera()`, `pickFromGallery()` (both use `mediaTypes: ['images']` and `quality: PHOTO_QUALITY`, return `{ uri } | null` for cancel, and map a denied camera permission to a typed result), and `recoverPendingPhoto()`.
4. `locationService.ts`: `getCoordsOrNull()` (§6.6).
5. `journalRepository.ts`: `listEntries()` (newest first), `getEntry(id)`, `insertEntryAndClearActiveQuest(input)` (single transaction).
6. `completeQuestService.ts`: `completeQuest({ sidequest, sourceUri, note, coords })` implements the ordering and rollback in §6.6.
7. `journalStore.ts`: `entries`, `hydrate`, `addEntry`. Wire `bootstrap.ts`.
8. UI: `CompleteQuestScreen`, `JournalScreen`, `JournalDetailScreen`, `JournalCard`. Enable the Complete button in `SidequestsScreen` to navigate to `CompleteQuest`. Register `CompleteQuest` and `JournalDetail` in `RootNavigator`.

**Allowed files**
`package.json`, `package-lock.json`, `app.json`, `src/storage/{photoStorage,journalRepository}.ts`, `src/services/{imageService,locationService,completeQuestService}.ts`, `src/store/{journalStore,bootstrap}.ts`, `src/navigation/RootNavigator.tsx`, `src/screens/quests/{SidequestsScreen,CompleteQuestScreen}.tsx`, `src/screens/journal/{JournalScreen,JournalDetailScreen}.tsx`, `src/components/journal/JournalCard.tsx`, `src/__tests__/storage/{journalRepository,photoStorage}.test.ts`, `src/__tests__/store/journalStore.test.ts`, `src/__tests__/services/{locationService,completeQuestService}.test.ts`.

**Tests added**
- `photoStorage.test.ts` (`expo-file-system` mocked with an in-memory fake): `importPhoto` returns a relative `journal/…` path and the copy exists with non-zero size. `deletePhoto` on a missing file does not throw. `resolvePhotoUri` is built from `Paths.document`.
- `locationService.test.ts` (`expo-location` mocked): granted returns coordinates. Denied returns `null` and does not call the position APIs. `canAskAgain === false` means no re-prompt. A timeout, or a thrown error, returns `null`.
- `journalRepository.test.ts`: insert stores the snapshot fields and nullable coordinates. `listEntries` is newest first. The insert and the `active_quest` delete are atomic (a forced failure leaves the quest in place and no journal row).
- `completeQuestService.test.ts`: with coordinates the entry has them. With `null` coordinates the entry saves without them. On DB failure the copied photo is deleted and the active quest remains. On success the active quest is cleared and the entry has the current timestamp.
- `journalStore.test.ts`: `hydrate()` returns persisted entries newest first (restart simulation). `addEntry` prepends.

**Final acceptance (manual, non-gating, performed after the gating commands pass):** run the full journey in airplane mode. Clear the app cache and confirm photos remain. Test camera denied, location denied, and location "don't ask again".

**Done when:** gating commands pass and every row of the §9 matrix is satisfied.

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
| Pure logic (weights, validation, loadout, picker, dates) | Direct unit tests, with the RNG injected |
| SQL schema, constraints, cascades, repositories | In-memory SQLite through the `Db` adapter (`better-sqlite3`), covering the real SQL and the real `CHECK` and `FOREIGN KEY` behavior |
| Stores | Run against the test DB through `__setDbForTests`. A "restart" is simulated by re-creating the store state and calling `hydrate()` |
| Device integrations (file system, picker, location) | `jest.mock` of the Expo modules. Services are thin and have injectable boundaries |
| Deprecated API usage | `noDeprecatedApis.test.ts` |
| UI rendering | Covered by `tsc` and the manual checklist. No UI test library is added, which keeps dependencies minimal. Screen logic lives in tested stores and utilities |

### 8.3 Test DB harness
`src/__tests__/helpers/testDb.ts` returns a `Db` backed by `better-sqlite3` in `:memory:` mode. Each test creates a fresh instance, applies migrations, and calls `__setDbForTests`. If `better-sqlite3` cannot load under the `jest-expo` environment, add `/** @jest-environment node */` to the DB test files. If its native prebuild is unavailable on the CI platform, replace it with `sql.js` inside this single helper file (the only file affected).

### 8.4 Manual verification (non-gating)
Run on the Android emulator or Expo Go after each step. It is reported by the verifier as "manual, not run" if no device is available, and never blocks the automated gate. The checklist per step is in each step's **Done when**.

---

## 9. Verification Matrix (SPEC → Implementation → Tests)

| Story | Key acceptance criterion (SPEC) | Step | Implementation modules | Automated tests |
|---|---|---|---|---|
| **US 1.1** Add Gear Item | Name non-empty, weight > 0, item appears and persists | 1, 3 | `utils/validation.ts`, `storage/gearRepository.ts`, `store/gearStore.ts`, `screens/gear/GearFormScreen.tsx` | `utils/validation.test.ts`, `storage/gearRepository.test.ts`, `store/gearStore.test.ts` (persist and hydrate) |
| **US 1.2** Weight Breakdown | Base/Consumable/Worn totals by category in g and kg, instant recalculation | 1, 3 | `utils/weight.ts`, `useWeightSummary` in `gearStore.ts`, `components/gear/{WeightSummaryCard,CategoryBreakdownList}.tsx` | `utils/weight.test.ts`, `store/gearStore.test.ts` (recompute after add/update/remove) |
| **US 1.3** Edit & Delete | Updates reach the Gear Log and linked packing-list totals immediately | 3, 4 | `gearRepository.updateGear/deleteGear`, `gearStore.update/remove`, FK `ON DELETE CASCADE`, `tripStore.dropGear` | `storage/gearRepository.test.ts`, `storage/migrations.test.ts` (cascade), `storage/tripRepository.test.ts` (cascade), `store/tripStore.test.ts` (drop after delete), `utils/loadout.test.ts` (weight edit propagates) |
| **US 2.1** Select Gear for Trip | Toggle which gear items belong to the trip | 4 | `storage/tripRepository.ts`, `store/tripStore.ts`, `screens/trip/SelectGearScreen.tsx` | `storage/tripRepository.test.ts`, `store/tripStore.test.ts` |
| **US 2.2** Check-off | Live packed count and weight vs planned, persisted offline | 4 | `utils/loadout.ts`, `store/tripSelectors.ts`, `components/trip/{ChecklistRow,PackProgressBar}.tsx`, `screens/trip/TripPackScreen.tsx` | `utils/loadout.test.ts`, `store/tripStore.test.ts` (toggle and hydrate) |
| **US 3.1** Generate & Reroll | Random title and description, reroll differs, one active quest | 5 | `data/sidequests.*`, `utils/questPicker.ts`, `storage/questRepository.ts`, `store/questStore.ts`, `screens/quests/SidequestsScreen.tsx` | `data/sidequestsData.test.ts`, `utils/questPicker.test.ts`, `storage/questRepository.test.ts`, `store/questStore.test.ts` |
| **US 3.2** Complete with Photo | Camera or gallery, date/time, optional GPS, saved entry; GPS denial does not block | 6 | `services/{imageService,locationService,completeQuestService}.ts`, `storage/{photoStorage,journalRepository}.ts`, `screens/quests/CompleteQuestScreen.tsx` | `services/locationService.test.ts`, `services/completeQuestService.test.ts`, `storage/photoStorage.test.ts`, `storage/journalRepository.test.ts` |
| **US 3.3** View Photo Journal | Chronological cards (thumbnail, title, date, optional coordinates) that persist | 6 | `store/journalStore.ts`, `screens/journal/{JournalScreen,JournalDetailScreen}.tsx`, `components/journal/JournalCard.tsx` | `store/journalStore.test.ts`, `storage/journalRepository.test.ts` (ordering, persistence) |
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
| 8 | **Single hard-coded active trip.** | Matches SPEC v1. The `trips` table keeps multi-trip support cheap. |
| 9 | **Journal is append-only** (no edit or delete). | Not required by SPEC. Adding delete would also have to remove the photo file. |
| 10 | **Large camera photos in list views.** | Pick quality is 0.7 and Android downsamples to view size. A thumbnail pipeline is a post-v1 optimization. |
| 11 | **Orphaned photo files** after a crash between copy and insert. | The rollback in `completeQuestService` handles caught errors. An optional startup sweep is deferred to post-v1. |
| 12 | **Placeholders replaced across steps** (e.g. `GearLogScreen` is created in Step 2 and filled in Step 3). | Every such file is listed under both steps' Allowed files, so the verifier sees the re-touch as in-scope. |
| 13 | **`app.json` and `package.json` are touched in several steps.** | Each step lists exactly which dependency or plugin it may add. The verifier checks the diff against that list. |