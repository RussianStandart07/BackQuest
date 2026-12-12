# DESIGN.md – BackQuest

> Technical architecture for the BackQuest Android MVP. It translates `SPEC.md` (v1) into concrete technology, structure, data, and build order. No application code is written until this document is approved.

**Guiding principles**

1. **Offline-first by construction:** no network dependency anywhere in the app, and no `fetch` calls.
2. **Single source of truth on disk:** SQLite holds all structured data and the app's document directory holds all photos. In-memory state is a cache of what is on disk.
3. **Derive, don't duplicate:** weights are stored once, on the gear item. Totals and trip loadouts are computed from it, which is what makes US 1.3 ("updates linked packing list immediately") hold by design.
4. **Minimal, Expo-Go-safe dependencies:** only packages bundled with Expo Go, with no custom native modules and no dev-client requirement.
5. **Thin layers:** `screens → store → storage`, with pure logic (weights, quest picking) isolated in testable utilities.

---

## 1. Tech Stack & Libraries

### 1.1 Core

| Concern | Choice | Rationale |
|---|---|---|
| Framework | React Native + **Expo (current SDK that Expo Go on Android supports)** | Required by SPEC §4. Pin the exact SDK in `package.json` at scaffold time. |
| Language | **TypeScript** (`strict: true`) | Required by SPEC §4. |
| Template | `npx create-expo-app backquest --template blank-typescript` | Minimal base with no router or boilerplate to remove. |

### 1.2 Libraries

All Expo packages are installed with `npx expo install <pkg>` so versions match the SDK.

| Purpose | Package | Notes |
|---|---|---|
| Local database | `expo-sqlite` | Relational storage with foreign keys and cascading deletes, which the gear↔trip relationship needs (see §3). Works in Expo Go. |
| Photo files | `expo-file-system` | Copies photos into the persistent document directory (SPEC §6.3). |
| Camera & gallery | `expo-image-picker` | `launchCameraAsync` and `launchImageLibraryAsync`. On Android the gallery uses the system Photo Picker and needs no storage permission. |
| Location (optional) | `expo-location` | Foreground permission only. Denial is handled gracefully (SPEC §6.2). |
| Navigation | `@react-navigation/native`, `@react-navigation/bottom-tabs`, `@react-navigation/native-stack` | Explicit bottom tabs plus a root stack for form and modal screens. |
| Nav peer deps | `react-native-screens`, `react-native-safe-area-context` | Required by React Navigation and bundled in Expo Go. |
| UI state | `zustand` | About 1 KB and pure JS. Gives selector-based re-renders with no provider boilerplate. |
| Icons | `@expo/vector-icons` | Ships with Expo and is used for tab icons. No extra install. |
| Splash | `expo-splash-screen` | Holds the splash until the DB is open and the stores are hydrated. |

**Dev dependencies:** `typescript`, `@types/react`, `jest` + `jest-expo` (unit tests for pure utilities only), `eslint` + `prettier` (optional).

### 1.3 Decisions and alternatives

- **SQLite over AsyncStorage:** AsyncStorage is a string key-value store. Cascading deletes, "which gear is in the trip", and chronological journal queries would all need hand-rolled consistency code. SQLite gives constraints, transactions, and indexed ordering for the cost of one package.
- **React Navigation over Expo Router:** Expo Router forces an `app/` directory and file-based routes. The requested `src/screens` structure and an explicit four-tab layout are more direct with React Navigation, and Expo Router is built on it anyway.
- **Zustand over Context or Redux:** Context re-renders broadly. Redux Toolkit is too heavy for four small stores.
- **Not used in v1:** `expo-media-library` (photos stay private to the app, not in the user's gallery), `expo-image-manipulator`, `expo-crypto` (integer IDs are enough), and any networking or analytics library.

### 1.4 Expo configuration (`app.json` essentials)

```jsonc
{
  "expo": {
    "name": "BackQuest",
    "slug": "backquest",
    "orientation": "portrait",
    "userInterfaceStyle": "automatic",
    "android": {
      "package": "com.backquest.app",
      "permissions": ["CAMERA", "ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION"]
    },
    "plugins": [
      ["expo-image-picker", { "cameraPermission": "BackQuest uses the camera to photograph your completed sidequests." }],
      ["expo-location", { "locationWhenInUsePermission": "BackQuest can attach your coordinates to journal entries." }],
      "expo-sqlite"
    ]
  }
}
```

---

## 2. Directory & File Structure

```
backquest/
├── App.tsx                         # Bootstrap: open DB → hydrate stores → render navigator
├── app.json
├── package.json
├── tsconfig.json                   # strict, path alias "@/*" → "src/*"
├── docs/
│   ├── SPEC.md
│   └── DESIGN.md
└── src/
    ├── types/                      # Pure TypeScript types only (no runtime code)
    │   ├── gear.ts                 # GearItem, GearCategory, WeightClass, GearInput
    │   ├── trip.ts                 # Trip, TripChecklistItem, TripLoadoutRow
    │   ├── sidequest.ts            # Sidequest, ActiveQuest
    │   ├── journal.ts              # JournalEntry, JournalEntryInput
    │   ├── weight.ts               # WeightSummary, CategoryBreakdown
    │   ├── navigation.ts           # RootStackParamList, TabParamList
    │   └── index.ts
    │
    ├── constants/
    │   ├── gear.ts                 # GEAR_CATEGORIES[], WEIGHT_CLASSES[] (single source for enums + labels)
    │   └── limits.ts               # MAX_NAME_LENGTH, MAX_WEIGHT_G, PHOTO_QUALITY, etc.
    │
    ├── data/
    │   ├── sidequests.json         # Static pool, 24 quests (SPEC §6.1 requires 20+)
    │   └── sidequests.ts           # Typed loader/validator for the JSON
    │
    ├── storage/                    # ALL persistence. Nothing outside this folder touches SQLite or the FS.
    │   ├── database.ts             # openDatabase(), PRAGMAs, runs migrations
    │   ├── migrations.ts           # Versioned SQL via PRAGMA user_version
    │   ├── gearRepository.ts       # CRUD for gear_items
    │   ├── tripRepository.ts       # Active trip + trip_items
    │   ├── questRepository.ts      # active_quest (single row)
    │   ├── journalRepository.ts    # journal_entries
    │   └── photoStorage.ts         # FS wrapper: ensureDir, importPhoto, resolveUri, deletePhoto
    │
    ├── store/                      # Zustand stores (in-memory cache + actions that write through)
    │   ├── gearStore.ts
    │   ├── tripStore.ts
    │   ├── questStore.ts           # candidate quest (ephemeral) + active quest (persisted)
    │   ├── journalStore.ts
    │   └── bootstrap.ts            # hydrateAll()
    │
    ├── services/                   # Device/OS integrations, isolated for easy mocking
    │   ├── imageService.ts         # Camera/gallery + permission handling + pending-result recovery
    │   └── locationService.ts      # Permission + time-boxed position fetch → coords | null
    │
    ├── utils/                      # Pure, unit-testable functions
    │   ├── weight.ts               # computeWeightSummary(), formatGrams(), gramsToKg()
    │   ├── questPicker.ts          # pickRandomQuest(pool, excludeIds)
    │   ├── validation.ts           # validateGearInput()
    │   └── date.ts                 # toIsoUtc(), formatJournalDate()
    │
    ├── navigation/
    │   ├── RootNavigator.tsx       # Native stack: Tabs + modal/form screens
    │   └── TabNavigator.tsx        # 4 bottom tabs
    │
    ├── screens/
    │   ├── gear/
    │   │   ├── GearLogScreen.tsx       # List + weight summary header
    │   │   └── GearFormScreen.tsx      # Add / Edit (same screen, mode by route param)
    │   ├── trip/
    │   │   ├── TripPackScreen.tsx      # Checklist + Packed vs Planned
    │   │   └── SelectGearScreen.tsx    # Toggle gear in/out of the trip
    │   ├── quests/
    │   │   ├── SidequestsScreen.tsx    # Generate / Reroll / Accept / Active quest card
    │   │   └── CompleteQuestScreen.tsx # Photo preview + note + GPS status + Save
    │   └── journal/
    │       ├── JournalScreen.tsx       # Chronological card list
    │       └── JournalDetailScreen.tsx # Full-size photo, note, coordinates
    │
    ├── components/
    │   ├── common/                 # Button, TextField, Screen, EmptyState, SectionHeader, Chip, ConfirmDialog
    │   ├── gear/                   # GearListItem, WeightSummaryCard, CategoryBreakdownList
    │   ├── trip/                   # ChecklistRow, PackProgressBar
    │   ├── quests/                 # QuestCard
    │   └── journal/                # JournalCard
    │
    ├── theme/
    │   ├── colors.ts               # Light/dark palette
    │   ├── spacing.ts
    │   └── typography.ts
    │
    └── __tests__/                  # Jest: utils/weight, utils/questPicker, utils/validation
```

**Dependency rule (enforced by review):**
`screens → components, store, utils` · `store → storage, utils, services` · `storage → types` · `utils → types`.
Screens never import from `storage/` directly.

---

## 3. Data Models & Local Storage Schema

### 3.1 Conventions

- **Weights:** stored as **integer grams**. Kilograms are derived at display time, so there are no floating-point drift problems in sums.
- **Timestamps:** ISO-8601 UTC strings (e.g. `2026-07-14T09:32:11.000Z`), converted to local time only when displayed.
- **IDs:** SQLite `INTEGER PRIMARY KEY AUTOINCREMENT` for user data, and stable string IDs (`"q-001"`) for the static quest pool.
- **Booleans:** `INTEGER` 0/1 in SQL, mapped to `boolean` in repositories.
- **Enums:** stored as text with `CHECK` constraints. TypeScript unions are derived from constant arrays so the two cannot drift apart.

### 3.2 TypeScript interfaces

```ts
// src/constants/gear.ts
export const GEAR_CATEGORIES = [
  'Shelter', 'Sleep System', 'Cooking', 'Clothing', 'Electronics', 'Other',
] as const;

export const WEIGHT_CLASSES = ['Base Weight', 'Consumable', 'Worn'] as const;
```

```ts
// src/types/gear.ts
import { GEAR_CATEGORIES, WEIGHT_CLASSES } from '@/constants/gear';

export type GearCategory = (typeof GEAR_CATEGORIES)[number];
export type WeightClass = (typeof WEIGHT_CLASSES)[number];

export interface GearItem {
  id: number;
  name: string;               // trimmed, 1..80 chars
  category: GearCategory;
  weightGrams: number;        // integer, > 0
  weightClass: WeightClass;
  createdAt: string;          // ISO UTC
  updatedAt: string;          // ISO UTC
}

/** Form payload for create/update (no id/timestamps). */
export type GearInput = Pick<GearItem, 'name' | 'category' | 'weightGrams' | 'weightClass'>;
```

```ts
// src/types/trip.ts
export interface Trip {
  id: number;
  name: string;               // default "My Trip"
  isActive: boolean;          // v1: exactly one active trip
  createdAt: string;
}

/** A gear item's membership in a trip. Weight is NOT copied; it is read from GearItem. */
export interface TripChecklistItem {
  id: number;
  tripId: number;
  gearItemId: number;         // FK → gear_items.id (ON DELETE CASCADE)
  isPacked: boolean;
  addedAt: string;
}

/** View model produced by joining TripChecklistItem with GearItem (never persisted). */
export interface TripLoadoutRow extends TripChecklistItem {
  gear: GearItem;
}
```

```ts
// src/types/sidequest.ts
export type QuestDifficulty = 'Easy' | 'Medium' | 'Hard';
export type QuestTheme = 'Nature' | 'Photography' | 'Mindfulness' | 'Fitness' | 'Exploration' | 'Camp Life';

/** Static, bundled in src/data/sidequests.json. Never written to the database. */
export interface Sidequest {
  id: string;                 // stable: "q-001" … "q-024"
  title: string;
  description: string;
  theme: QuestTheme;
  difficulty: QuestDifficulty;
}

/** The single quest the hiker has accepted. Persisted so it survives restarts. */
export interface ActiveQuest {
  sidequestId: string;        // references Sidequest.id in the static pool
  acceptedAt: string;         // ISO UTC
}
```

```ts
// src/types/journal.ts
export interface JournalEntry {
  id: number;
  sidequestId: string;        // informational; the pool is not a FK target
  questTitle: string;         // SNAPSHOT at completion time
  questDescription: string;   // SNAPSHOT at completion time
  photoPath: string;          // RELATIVE path, e.g. "journal/1752485531000-a3f9.jpg"
  completedAt: string;        // ISO UTC
  latitude: number | null;    // null if permission denied / unavailable
  longitude: number | null;
  note: string | null;        // optional, ≤ 500 chars
}

export type JournalEntryInput = Omit<JournalEntry, 'id'>;
```

```ts
// src/types/weight.ts
import { GearCategory, WeightClass } from './gear';

export interface WeightSummary {
  base: number;               // grams
  consumable: number;
  worn: number;
  total: number;
  byCategory: Record<GearCategory, Record<WeightClass, number>>;  // grams
}
```

### 3.3 SQLite schema (migration v1)

Database file: `backquest.db`. Applied by `migrations.ts` and tracked with `PRAGMA user_version`.

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;           -- re-issued on every connection open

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
  trip_id       INTEGER NOT NULL REFERENCES trips(id)       ON DELETE CASCADE,
  gear_item_id  INTEGER NOT NULL REFERENCES gear_items(id)  ON DELETE CASCADE,
  is_packed     INTEGER NOT NULL DEFAULT 0 CHECK (is_packed IN (0,1)),
  added_at      TEXT    NOT NULL,
  UNIQUE (trip_id, gear_item_id)
);
CREATE INDEX idx_trip_items_trip ON trip_items(trip_id);

-- Single-row table (id fixed to 1): at most one accepted quest at a time.
CREATE TABLE active_quest (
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
  CHECK ((latitude IS NULL) = (longitude IS NULL))   -- both or neither
);
CREATE INDEX idx_journal_completed_at ON journal_entries(completed_at DESC);
```

### 3.4 Schema decisions

| Decision | Why |
|---|---|
| `trip_items` stores only the link and `is_packed`, with no weight | Editing a gear item's weight (US 1.3) is reflected in the trip automatically. |
| `ON DELETE CASCADE` on `gear_item_id` | Deleting gear removes it from the loadout in the same statement. |
| `UNIQUE(trip_id, gear_item_id)` | Toggling an item can never create duplicates. |
| `trips` is a table although v1 has one trip | A "My Trip" row is seeded on first launch. This avoids a schema change if multi-trip support is added later. |
| `active_quest` is a one-row table | It enforces "one active quest" at the database level. |
| Journal stores a title/description **snapshot** | History is unaffected if the bundled quest pool changes in an app update. |
| `photo_path` is **relative** | Absolute `file://` URIs can change between app updates or restores. The base directory is resolved at render time. |

### 3.5 File storage layout

```
<documentDirectory>/
└── journal/
    ├── 1752485531000-a3f9.jpg
    └── …
```

File name = `${Date.now()}-${4 random hex chars}.jpg`. The extension comes from the picked asset (default `.jpg`).

---

## 4. Navigation & Screen Architecture (UX Flow)

### 4.1 Structure

```
RootNavigator (native stack)
├── Tabs (bottom tabs)  ← initial route
│   ├── 🎒 Gear Log      → GearLogScreen
│   ├── ✅ Trip Pack     → TripPackScreen
│   ├── 🧭 Sidequests    → SidequestsScreen
│   └── 📖 Journal       → JournalScreen
└── Pushed / modal screens (hide the tab bar)
    ├── GearForm          params: { mode: 'create' } | { mode: 'edit', gearId }
    ├── SelectGear        (choose which gear is in the trip)
    ├── CompleteQuest     params: { sidequestId }
    └── JournalDetail     params: { entryId }
```

Placing the form and modal screens in the root stack keeps route typing simple (one `RootStackParamList`) and gives full-screen forms without the tab bar.

### 4.2 Screens

| Screen | Responsibilities | Reads from | Writes via |
|---|---|---|---|
| **GearLog** | `WeightSummaryCard` (Base, Consumable, Worn, Total in g and kg) · per-category breakdown · list of items grouped by category · FAB "Add item" · tap item → Edit · empty state | `gearStore` | – |
| **GearForm** | Name, category picker, weight (g), weight class picker · inline validation · Save · Delete (edit mode, with confirm) | `gearStore` | `gearStore.add / update / remove` |
| **TripPack** | Header: *Packed X/Y items · Packed 3,200 g / Planned 5,400 g* + progress bar · checklist rows with checkbox · "Edit loadout" → SelectGear · empty state | `tripStore` + `gearStore` (joined) | `tripStore.togglePacked` |
| **SelectGear** | All gear grouped by category with a switch per item · running planned weight | `gearStore`, `tripStore` | `tripStore.setItemInTrip` |
| **Sidequests** | No active quest: *Generate Quest* → shows candidate (title, description, theme, difficulty) with **Reroll** and **Accept**. Active quest: card with **Complete with Photo** and **Abandon** | `questStore` | `questStore.generate / reroll / accept / abandon` |
| **CompleteQuest** | Source sheet (Take photo / Choose from gallery) · photo preview · optional note · GPS status line ("Location will be attached" / "No location – permission denied") · **Save** | `questStore` | `journalStore.addFromQuest` |
| **Journal** | Reverse-chronological `JournalCard` list (thumbnail, quest title, date, coordinates if present) · empty state · tap → detail | `journalStore` | – |
| **JournalDetail** | Full-width photo, title, description, date/time, coordinates, note | `journalStore` | – |

### 4.3 Cross-screen data flow

```mermaid
flowchart LR
  subgraph Persistent["SQLite + document directory"]
    G[(gear_items)]
    T[(trip_items)]
    A[(active_quest)]
    J[(journal_entries)]
    P[[journal/*.jpg]]
  end

  GearLog -- add/edit/delete --> G
  G -- cascade on delete --> T
  G -. weight / name read live .-> TripPack
  SelectGear -- toggle membership --> T
  TripPack -- toggle packed --> T
  Sidequests -- accept --> A
  A --> CompleteQuest
  CompleteQuest -- copy photo --> P
  CompleteQuest -- insert entry + clear active --> J
  J --> Journal
  P --> Journal
```

Key flows:

1. **Edit gear weight:** `GearForm` → `gearStore.update` → SQLite → store state replaced → both GearLog totals and TripPack Planned/Packed weights recompute on the next render, because both derive from `gearStore.items`.
2. **Delete gear:** `gearStore.remove` → `DELETE` (cascades to `trip_items`) → `tripStore` drops the orphaned row in memory → all totals update.
3. **Complete quest** (details in §5.4): photo is imported to persistent storage, then the journal row is inserted and `active_quest` cleared in one transaction.

### 4.4 UX rules

- Destructive actions (delete gear, abandon quest) always use a confirm dialog.
- Weight formatting: `formatGrams(2350)` → `"2,350 g (2.35 kg)"`. Per-item rows show grams only.
- All lists have explicit empty states with a clear next action.
- The tab bar and screens respect safe-area insets and the system dark/light theme.

---

## 5. State Management & Offline Persistence Strategy

### 5.1 Layering

```
Screen / Component
      │  (selectors + actions)
      ▼
Zustand store  ── in-memory cache, derived selectors
      │  (awaits)
      ▼
Repository     ── SQL + row↔model mapping (storage/*.ts)
      ▼
expo-sqlite  /  photoStorage (expo-file-system)
```

### 5.2 Write-through, not optimistic

Every mutation follows the same order:

1. Validate input (`utils/validation.ts`).
2. `await` the repository write. The local DB is fast, so there is no need for optimistic UI.
3. On success, update store state from the persisted result (including the new `id`).
4. On failure, leave state untouched and surface an error. The UI never shows data that is not on disk.

This guarantees "persists across app restarts" (US 1.1, 2.2, 3.3) because what the UI shows is only what was successfully written.

### 5.3 Hydration & bootstrap

`App.tsx` flow:

1. Keep the splash visible (`expo-splash-screen`).
2. `openDatabase()` → `PRAGMA foreign_keys = ON` → run pending migrations → seed the default `trips` row if none exists.
3. `hydrateAll()` loads the gear, active trip + items, active quest, and journal entries (a few small queries in parallel).
4. Hide the splash and render `RootNavigator`.

If bootstrap fails (corrupt DB, disk full), show a full-screen error with a Retry button instead of a blank app.

### 5.4 Store responsibilities

| Store | State | Key actions |
|---|---|---|
| `gearStore` | `items: GearItem[]` | `hydrate, add, update, remove` |
| `tripStore` | `trip: Trip`, `rows: TripChecklistItem[]` | `hydrate, setItemInTrip(gearId, inTrip), togglePacked(gearId), dropGear(gearId)` |
| `questStore` | `candidate: Sidequest \| null` (**ephemeral**), `active: ActiveQuest \| null` (**persisted**) | `hydrate, generate, reroll, accept, abandon, clearActive` |
| `journalStore` | `entries: JournalEntry[]` (sorted newest first) | `hydrate, addFromQuest` |

**Derived data lives in selectors and hooks, never in persisted state:**

- `useWeightSummary()` → `computeWeightSummary(gearStore.items)` (pure, memoized).
- `useTripLoadout()` → joins `tripStore.rows` with `gearStore.items` by `gearItemId` and ignores any orphan row. It returns `{ rows, plannedGrams, packedGrams, packedCount, totalCount }`.

Because `trip_items` has no weight column and the loadout is joined at read time, **no manual synchronization code exists between Gear Log and Trip Pack**.

### 5.5 Sidequest generation logic

- The pool is bundled (`sidequests.json`) and validated once at startup. A dev-time assertion checks unique IDs and `length ≥ 20`.
- `pickRandomQuest(pool, excludeIds)` is pure and unit-tested.
  - **Generate:** `excludeIds = []`
  - **Reroll:** `excludeIds = [candidate.id]`, so a different quest is guaranteed (US 3.1).
- The candidate is held in memory only. **Accept** writes `active_quest`, which is the only persisted state. If the app is killed before accepting, the next launch starts clean.
- While a quest is active, the generator UI is hidden. The hiker must complete or abandon it first, which satisfies "accept one active quest".

### 5.6 Photo persistence (Android-safe)

**Problem:** `expo-image-picker` returns URIs in the app **cache** directory, which Android may clear at any time. A journal that points at cache files would silently lose photos.

**Solution** (`storage/photoStorage.ts` is the only module that touches the FS):

| Step | Detail |
|---|---|
| 1. Capture | `imageService.pickPhoto('camera' \| 'gallery')` with `quality: 0.7`, `allowsEditing: false`, `mediaTypes: images`. This returns a temporary cache URI. |
| 2. Ensure directory | `ensureDir('<documentDirectory>/journal/')` (idempotent). |
| 3. Import | Copy the cache file to `journal/<timestamp>-<rand>.jpg`, then **verify** that the destination exists and has size > 0. |
| 4. Persist | Insert the `journal_entries` row with the **relative** `photoPath`. |
| 5. Clean up | Best-effort delete of the cache original. |
| 6. Render | `resolveUri(photoPath)` → `<documentDirectory> + photoPath`. |

**Failure ordering** (keeps disk and DB consistent):

```mermaid
sequenceDiagram
  participant UI as CompleteQuest
  participant IMG as imageService
  participant LOC as locationService
  participant FS as photoStorage
  participant DB as SQLite (transaction)

  UI->>IMG: pickPhoto(camera|gallery)
  IMG-->>UI: cacheUri (or cancelled)
  UI->>LOC: getCoordsOrNull() (≤ 5 s, never throws)
  LOC-->>UI: {lat,lng} | null
  UI->>FS: importPhoto(cacheUri)
  FS-->>UI: relativePath
  UI->>DB: BEGIN → INSERT journal_entries → DELETE active_quest → COMMIT
  alt DB error
    UI->>FS: deletePhoto(relativePath)   %% roll back the copy
    UI-->>UI: show error, active quest remains
  else success
    UI->>FS: delete cache original (best effort)
    UI-->>UI: update journalStore + questStore, navigate to Journal
  end
```

**Android-specific safeguards:**

- **Process death during camera capture:** Android can kill the app while the camera is open. On `CompleteQuest` mount (and on app start while a quest is active), call `ImagePicker.getPendingResultAsync()` to recover a captured photo.
- **Permissions:** the camera permission is requested lazily, only when "Take photo" is tapped. If it is denied, the sheet offers "Choose from gallery" as the fallback.
- **GPS denial (SPEC §6.2):** `locationService.getCoordsOrNull()` never throws and never blocks saving.
  - It requests foreground permission once. If the user denied it with "don't ask again" (`canAskAgain === false`), it does not re-prompt.
  - It tries the cached last-known position first. Otherwise it fetches a fix with balanced accuracy, **time-boxed to about 5 seconds**.
  - Any failure (denied, timeout, location services off) returns `null`, and the entry is saved with `latitude/longitude = NULL`.
- **FS API surface:** Expo's `expo-file-system` API differs between recent SDKs (a newer class-based API and a `/legacy` entry point). `photoStorage.ts` exposes only `ensureDir / importPhoto / resolveUri / deletePhoto`, so the rest of the app is unaffected by that choice. The API variant is fixed at scaffold time for the pinned SDK.
- **List performance:** journal thumbnails use `Image` with fixed dimensions and `resizeMode="cover"`. Android downsamples to the view size, which is sufficient for v1. Generating separate thumbnails is a possible later optimization.
- **Orphan cleanup (optional, M5):** on startup, delete files in `journal/` that no `journal_entries.photo_path` references. This only matters after a crash between the copy and the insert.

### 5.7 Integrity and error handling

- `PRAGMA foreign_keys = ON` is issued on each connection open (SQLite default is off).
- Multi-statement operations (complete quest, bulk trip updates) run inside `withTransactionAsync`.
- Migrations are forward-only and versioned. Version 1 is described in §3.3.
- Repositories translate DB errors into typed `StorageError`s. Stores catch them and expose `lastError` for screens to show as a toast or alert.
- Inputs are validated at the form level (UX) and again in the store action (safety). The DB `CHECK` constraints are the last line of defense.

### 5.8 Offline guarantee

No code path performs a network request. Every dependency is local: SQLite, the file system, the camera and gallery, and the optional GPS fix. (GPS needs no internet.) Acceptance for offline-first is verified in M5 by running the full flow in airplane mode.

---

## 6. Implementation Milestones

Each milestone ends with a runnable app on the Android emulator or Expo Go and a manual check against the listed acceptance criteria (AC). Unit tests are written for pure utilities as they are introduced.

### M0 – Project scaffold *(no features)*
- Create the Expo TypeScript project, enable strict TS and the `@/` alias, and install the §1.2 packages with `npx expo install`.
- Create the `src/` folder skeleton from §2 and set up `docs/`.
- Apply the `app.json` config and set up lint/format.
- **Done when:** the blank app runs on the Android emulator and Expo Go.

### M1 – Foundations: storage, types, navigation shell
- `types/`, `constants/`, `theme/`.
- `storage/database.ts` + `migrations.ts` (schema v1, PRAGMAs, default trip seed).
- `store/bootstrap.ts` + splash handling + bootstrap error screen.
- `RootNavigator` + `TabNavigator` with four placeholder screens.
- **Done when:** the app boots, creates the DB on first launch, and shows four working tabs. Relaunching does not re-run migrations.

### M2 – Epic 1: Gear Log
1. **US 1.1 Add Gear Item:** `validation.ts` (+ tests), `gearRepository.add`, `gearStore`, `GearFormScreen` (create mode), `GearLogScreen` list.
   *AC:* empty name or weight ≤ 0 is rejected with an inline message. A saved item appears immediately and survives an app restart.
2. **US 1.2 View Weight Breakdown:** `weight.ts` (`computeWeightSummary`, `formatGrams`, + tests), `WeightSummaryCard`, `CategoryBreakdownList`.
   *AC:* Base/Consumable/Worn totals are shown in g and kg, grouped by category, and recalculate on every add, edit, or delete.
3. **US 1.3 Edit & Delete:** `GearFormScreen` edit mode, `gearRepository.update/remove`, delete confirm dialog.
   *AC:* edits and deletes are reflected in the Gear Log immediately. Linked trip totals are verified once M3 exists.

### M3 – Epic 2: Packing Checklist
1. **US 2.1 Select Gear for a Trip:** `tripRepository`, `tripStore`, `SelectGearScreen`, and the `TripPack` empty state and list.
   *AC:* the user can toggle which Gear Log items are in the loadout, and the selection persists.
2. **US 2.2 Interactive Packing Check-off:** `useTripLoadout()` selector, `ChecklistRow`, `PackProgressBar`, and the "Packed X/Y · weight packed vs planned" header.
   *AC:* the checkbox updates the count and packed weight in real time and persists after a restart (offline).
3. **Cross-epic verification (closes US 1.3):** edit a gear weight and confirm Planned and Packed weights update. Delete a gear item that is in the trip and confirm it disappears from the loadout and the totals.

### M4 – Epic 3: Sidequests & Photo Journal
1. **US 3.1 Generate & Reroll:** author `sidequests.json` (24 quests) + typed loader and validator, `questPicker.ts` (+ tests), `questRepository`, `questStore`, `SidequestsScreen` (generate / reroll / accept / abandon / active card).
   *AC:* Generate shows a random quest. Reroll always yields a different one. Only one quest can be active, and it survives a restart.
2. **US 3.2 Complete Quest with Photo:** `photoStorage.ts`, `imageService.ts`, `locationService.ts`, `CompleteQuestScreen`, `journalRepository`, transactional save, pending-result recovery.
   *AC:* the camera or gallery opens, and the entry stores the date/time and GPS only if permitted. With GPS denied, the entry still saves without coordinates. The photo exists under `documentDirectory/journal/`.
3. **US 3.3 View Photo Journal:** `journalStore`, `JournalScreen` + `JournalCard`, `JournalDetailScreen`.
   *AC:* cards show thumbnail, title, date, and optional coordinates, newest first, and persist across restarts.

### M5 – Hardening & acceptance
- **Offline test:** run the complete user journey in airplane mode.
- **Persistence test:** force-stop the app and clear the app **cache** (Android settings). Confirm that gear, trip state, the active quest, and journal photos are all intact.
- **Permission matrix:** camera denied, location denied, and location denied with "don't ask again".
- **Edge cases:** very long names, a weight of 1 g and of 99,999 g, an empty journal, and 0 or 1 gear items in the trip.
- UI polish: dark mode, keyboard handling on forms, accessibility labels, and the empty and error states.
- Optional: orphan-photo sweep and a README with run instructions.
- **Done when:** every acceptance criterion in `SPEC.md` passes and the build runs from a clean `npm install && npx expo start`.

### Traceability matrix

| SPEC story | Milestone | Primary modules |
|---|---|---|
| US 1.1 Add Gear | M2.1 | `GearFormScreen`, `gearRepository`, `validation` |
| US 1.2 Weight Breakdown | M2.2 | `utils/weight`, `WeightSummaryCard` |
| US 1.3 Edit & Delete | M2.3 (+ M3.3) | `GearFormScreen`, FK `ON DELETE CASCADE` |
| US 2.1 Select Gear | M3.1 | `SelectGearScreen`, `tripRepository` |
| US 2.2 Check-off | M3.2 | `useTripLoadout`, `ChecklistRow` |
| US 3.1 Generate & Reroll | M4.1 | `questPicker`, `questStore` |
| US 3.2 Complete w/ Photo | M4.2 | `imageService`, `photoStorage`, `locationService` |
| US 3.3 Journal | M4.3 | `JournalScreen`, `journalRepository` |

---

## Decisions for your review

1. **Integer grams only:** the weight field accepts whole grams (for example `12`, not `12.5`). This is simple and exact for sums. Say so if you want decimal grams instead.
2. **Single active trip:** v1 has exactly one "My Trip" (a table row is seeded), with no trip creation or switching UI.
3. **Journal is append-only:** no edit or delete of journal entries, since SPEC §3 does not require it. Adding delete would also remove the photo file.
4. **React Navigation, not Expo Router:** chosen to match the requested `src/screens` layout (§1.3).
5. **Zustand as the only state dependency:** a Context + `useReducer` approach is possible if you want zero extra state libraries.
6. **Photos are private to the app:** nothing is saved to the phone's gallery (no `expo-media-library`), per SPEC §6.3.
7. **Quest pool authoring:** I will draft the 24 quests (themes: Nature, Photography, Mindfulness, Fitness, Exploration, Camp Life) in M4.1 for your approval before they are bundled.