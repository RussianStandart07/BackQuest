# BackQuest

An offline-first Android app for backpackers: plan your gear and pack weight, take on sidequests in the Slovak Carpathians, and keep a photo journal of your hikes.

- [Overview](#overview)
- [Download and install](#download-and-install)
- [Features](#features)
- [Tech stack and architecture](#tech-stack-and-architecture)
- [Development](#development)
- [License](#license)

## Overview

BackQuest combines three things a hiker usually keeps apart:

- **A gear planner and pack weight calculator.** Keep an inventory of your equipment and see what each pack weighs before you leave.
- **A sidequest tracker.** Get a challenge from a built-in catalog of Slovak Carpathian trips, or add your own.
- **A hike journal.** Record trips with a photo, a date, notes and the pack you carried.

### Principles

- **Works without a signal.** Mountain trails often have none. Every core feature runs offline.
- **Your data stays on your phone.** Everything is stored in a local SQLite database, with photos in the app's private storage. There is no account, server or cloud sync.
- **You can take it with you.** A full backup, photos included, moves everything to another phone.
- **Calm to look at.** A light teal and sage design, with an optional dark teal and slate theme.

## Download and install

The app is for **Android**.

**[Download BackQuest-v1.0.0.apk](https://github.com/RussianStandart07/BackQuest/releases/download/v1.0.0/BackQuest-v1.0.0.apk)** (about 85 MB) · [release notes](https://github.com/RussianStandart07/BackQuest/releases/tag/v1.0.0)

1. On your Android phone, open <https://github.com/RussianStandart07/BackQuest/releases/tag/v1.0.0>.
2. Under **Assets**, tap `BackQuest-v1.0.0.apk`.
3. Open the downloaded file from the notification or your **Downloads** folder.
4. If Android blocks the installation, tap **Settings** in the prompt and turn on **Allow from this source** for the app you downloaded with (your browser or file manager). You can also find this under **Settings → Apps → Special app access → Install unknown apps**. Menu names differ between phone makers.
5. Go back, tap **Install**, then **Open**.
6. Afterwards you can turn **Allow from this source** off again.

The app asks for the **camera** only when you take a photo, and for **location** only when you complete a sidequest. You can refuse either: pick a photo from the gallery instead, and the entry is saved without coordinates.

> **Uninstalling deletes your data.** Export a [full backup](#full-backup-and-restore) first.

## Features

The bottom bar has **My Packs**, **Gear Locker**, **Sidequests** and **Journal**, with a **+** button in the middle for a new pack, gear item or journal entry. The **⋮** button at the top right opens **Settings**.

### Gear Locker

Your inventory of equipment. Each item has:

| Field | Notes |
|---|---|
| Name | Required |
| Brand | Optional |
| Weight | Required; entered in `g` or `kg`, stored in grams |
| Price | Optional |
| Category | Shelter, Sleep System, Cooking, Clothing, Electronics, Backpack or Other |
| Weight class | Base Weight, Consumable or Worn |
| Notes | Optional |
| Photo | Optional, from the camera or gallery |

- **Search** by name, brand or notes. Diacritics and capitals are ignored, so `krivan` finds `Kriváň`.
- **Filter** by category and weight class.
- **Summary cards** show item counts per category and weight totals by class.
- **Total value** of your gear appears once items have prices.
- Show cards in **standard** or **compact** form, optionally **grouped by category**.

### Packs

Create as many packs as you like, one per kind of trip.

- Each pack has a name, an optional description and optional **notes and reminders** (charge the powerbank, buy fuel).
- **Add gear** from your Gear Locker, with search and category filters. An item can be in several packs, but only once in each; there are no quantities.
- **Weights:** total weight counts every item in the pack; base weight counts only items in the Base Weight class. A colored bar shows the weight per category.
- **Pack value** totals the prices of the items.
- **Packing checklist:** tick items as they go into your backpack and watch packed weight against planned weight.
- **Search and filter inside a pack** by text, category, and All / Unpacked / Packed. Filtering never changes the totals.
- **Uncheck all** resets the checklist after a hike.
- **Duplicate** copies a pack as `<name> (Copy)` with the same gear, all unchecked.
- **Edit** mode (in Settings) swaps the checkboxes for buttons that remove gear from the pack.
- Search your packs by name or description, and sort them alphabetically, by weight or newest first.

Deleting a pack never deletes your gear.

### Sidequests

The catalog has **35 trips** of two or three days, each with a destination, its elevation, an approximate distance, a difficulty (Easy, Medium or Hard), a theme (Nature, Photography, Mindfulness, Fitness, Exploration or Camp Life) and sometimes a note on access or safety.

| Region | Mountain ranges |
|---|---|
| Western & Central | Malé Karpaty, Biele Karpaty, Považský Inovec, Strážovské vrchy, Javorníky, Tribeč, Vtáčnik, Štiavnické vrchy, Kremnické vrchy, Poľana |
| Eastern & Southern | Muránska planina, Slovenský raj, Slovenský kras, Volovské vrchy, Čergov, Slanské vrchy, Vihorlatské vrchy, Poloniny |
| Higher Ranges | Vysoké Tatry, Nízke Tatry, Malá Fatra, Veľká Fatra, Chočské vrchy, Oravské Beskydy, Kysucké Beskydy |

1. **Generate** a random quest, and **reroll** if it does not suit you.
2. **Accept** it. One quest can be active at a time, and you can abandon it.
3. **Complete** it with a photo, and optionally a note and the pack you used. The date is recorded, plus GPS coordinates if you allow them.

**Custom sidequests:** add your own with a title, mountain range and region, elevation, distance, duration in days, difficulty and description. They join the random generator and can be edited or deleted. The built-in quests cannot be changed, and journal entries keep a deleted quest's details.

> Distances and elevations are approximate. Check current trail closures and overnight rules before you go.

### Journal

A newest-first record of your trips, created by completing a sidequest or written by hand.

- **An entry holds:** title, date and time, optional notes, photo, linked sidequest, linked pack, and a mountain range for entries without a sidequest.
- **The detail view** shows everything saved, including the linked pack's name and total weight. For sidequest entries it also shows the quest's difficulty, place, elevation, distance and duration.
- **Edit or delete** any entry, and replace or remove its photo.
- **Search** by title, mountain range, region or note; **filter** by All, With Photo, Sidequests or Standalone, and by mountain range or pack.

### Settings

| Setting | Options |
|---|---|
| Dark mode | On or off |
| Group gear by category | On or off |
| Pin summary cards | Keeps totals visible while a list scrolls |
| Weight format | Metric (g / kg), grams only, or imperial (lb / oz) |
| Pack order | Alphabetical, heaviest, lightest or newest first |
| Gear view | Standard or compact |
| Packing mode | Checklist or edit |
| Currency | EUR, USD, GBP or CZK. Changes the symbol only; amounts are not converted |
| Default categories | Which categories **Add gear** shows first |

### Full backup and restore

Moving to a new phone:

1. On the old phone, open **Settings** and choose **Export full backup**. Share the `BackQuest-backup-YYYY-MM-DD.zip` file somewhere off the phone, such as your computer or cloud drive.
2. On the new phone, install BackQuest, open **Settings** and choose **Import full backup**.
3. Pick the file, check the counts shown and confirm.

The file holds your gear, packs, checklists, custom and active sidequests, journal entries, settings and photos.

- Importing **replaces** everything on the phone.
- The file is checked first; if it is damaged or the restore fails, nothing changes.
- The file is **not encrypted** and contains your photos and locations. Keep it somewhere private.

## Tech stack and architecture

| Area | Technology |
|---|---|
| Framework | [Expo](https://docs.expo.dev/versions/v58.0.0/) SDK 58, React Native 0.88, React 19 |
| Language | TypeScript (strict) |
| Navigation | React Navigation (bottom tabs and native stack) |
| State | Zustand |
| Database | `expo-sqlite` |
| Files and photos | `expo-file-system`, `expo-image-picker` |
| Device features | `expo-location`, `expo-sharing`, `expo-document-picker` |
| Backup archive | `fflate` |
| Testing | Jest (`jest-expo`), React Native Testing Library, `better-sqlite3` as the test database |

### Layers

Screens read and change data through stores; stores use repositories; only `storage/` touches SQLite and the file system.

```
Screen → Zustand store → repository (storage/) → SQLite / files
```

```
App.tsx              startup and error screen
src/
├── screens/         one folder per area: gear, packs, quests, journal, settings
├── components/      shared and per-area UI
├── navigation/      tabs, stack and the floating tab bar
├── store/           Zustand stores and startup loading
├── services/        multi-step work: photos, location, quest completion, backup
├── storage/         database, migrations, repositories, photo and backup files
├── utils/           pure functions: weights, prices, search, validation, zip
├── data/            the sidequest catalog (sidequests.json)
├── theme/           light and dark palettes, spacing, typography
├── types/           shared TypeScript types
├── constants/       categories, limits, default settings
└── __tests__/       unit, storage, store, service and component tests
assets/              app icon and splash images
scripts/             icon generator
```

### Data model

The database schema is versioned and migrated on startup (`src/storage/migrations.ts`, currently version 6).

| Table | Holds |
|---|---|
| `gear_items` | Your equipment |
| `packs` | Packs with description and notes |
| `pack_items` | Which gear is in which pack, and whether it is packed |
| `custom_sidequests` | Quests you created (deleted ones are only hidden) |
| `active_quest` | The accepted quest, at most one |
| `journal_entries` | Journal entries, optionally linked to a quest and a pack |
| `settings` | Your preferences |

The built-in quests are not in the database; they ship in `src/data/sidequests.json`. Photos are stored as files, and the database keeps their relative paths.

More detail: [`SPEC.md`](SPEC.md) (user stories) and [`DESIGN.md`](DESIGN.md) (technical design).

## Development

### Prerequisites

- **Node.js** `^22.13.0`, `^24.3.0` or `26` and newer, with npm
- **Git**
- An Android phone with **Expo Go** that supports SDK 58, or an **Android Emulator** (Android Studio)

### Set up and run

```bash
git clone https://github.com/RussianStandart07/BackQuest.git
cd BackQuest
npm install
npx expo start
```

Scan the QR code with Expo Go, or press `a` to open the emulator. If your phone cannot reach your computer, try `npx expo start --tunnel`.

### Checks

```bash
npx tsc --noEmit   # type check
npm test           # Jest test suite
npm run lint       # lint
```

Use `npx expo install <package>` to add a dependency, so that the version matches the Expo SDK.

### Build an Android APK

Builds run in the cloud with [EAS Build](https://docs.expo.dev/build/introduction/) and need a free Expo account. The `preview` profile in `eas.json` produces an APK.

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

The first build asks to generate an Android signing key. Keep using that key: Android only installs an update over the app if both are signed with it.

`app.json` is linked to the maintainer's EAS project. To build a fork, remove `owner` and `extra.eas.projectId`, change `android.package`, and let EAS create a project under your own account.

To publish a release, download the APK from the build page, rename it to `BackQuest-v1.0.0.apk` and attach it to a new release on GitHub.

The APK keeps its own data, separate from Expo Go. Use [full backup and restore](#full-backup-and-restore) to move data between them.

## License

BackQuest is released under the [MIT License](LICENSE). Copyright (c) 2026 RussianStandart07.
