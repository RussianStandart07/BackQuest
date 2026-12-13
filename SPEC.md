# SPEC.md – BackQuest

## 1. Problem Statement
Backpackers and solo hikers lack a simple, offline-first mobile tool to accurately track the weight of their gear while packing, and they often miss a layer of gamification and structured memory-keeping during their hikes.

## 2. Users and Roles
* **Hiker (Primary & Sole User):** A single offline user who manages their personal gear inventory, builds packing checklists in multiple packs, generates random outdoor sidequests, and records completed quests in a local photo journal. *(No admin or multi-user roles exist in v1).*

## 3. Product Hierarchy & Features (Initiative → Epics → User Stories)

### Initiative
**Build an offline-first Android MVP of BackQuest that combines precision backpacking gear weight management with gamified trail sidequests and a local photo journal.**

---

### Epic 1: Gear Locker (Personal Gear Inventory)
*Goal: Allow the hiker to catalog all owned equipment and automatically calculate total weights.*

* **US 1.1 – Add Gear Item:** As a hiker, I want to add a new gear item with a name, category (*Shelter, Sleep System, Cooking, Clothing, Electronics, Backpack, Other*), weight, and weight classification (*Base Weight, Consumable, Worn*), optionally with a brand, price, notes and a photo, so that I know everything I own.
  * *Acceptance Criteria:* Form validates non-empty name and numeric weight > 0; weight can be entered in g or kg and is stored in grams; brand, notes and photo (camera or gallery) are optional; saved item immediately appears in the Gear Locker and persists across app restarts.
* **US 1.2 – View Weight Breakdown:** As a hiker, I want to see my total Base Weight, Consumable Weight, and Worn Weight automatically summed up and grouped by category, so that I can analyze my pack load.
  * *Acceptance Criteria:* Totals recalculate instantly in grams (and kg) whenever an item is added, edited, or deleted. A category summary also shows the number of items per category.
* **US 1.3 – Edit & Delete Gear Item:** As a hiker, I want to edit details or delete an existing gear item, so that my inventory stays accurate when I replace gear.
  * *Acceptance Criteria:* Updating or deleting an item updates the Gear Locker and the totals of every pack that contains it immediately.

* **US 1.4 – Search & Filter Gear:** As a hiker, I want to search my Gear Locker and filter it by category and weight type, so that I can find an item quickly.
  * *Acceptance Criteria:* A search field filters in real time by name, brand or notes; filter pills offer All plus the 7 categories, and All / Base / Consumable / Worn; search and both filters apply together. Each category has its own color, used consistently on gear cards, category summary bars, filter pills and the segmented weight breakdown bars on pack cards and pack detail. Cards, summary bars and pills always show the category name with the color.

* **US 1.5 – Gear Price & Value:** As a hiker, I want to record what an item cost, so that I know the value of my gear and of what I carry.
  * *Acceptance Criteria:* Price is optional, in EUR (`€`), accepts decimals such as `149.90` and rejects negative values; gear cards and pack rows show it when set; the Gear Locker shows the total value of all gear and a pack shows the total value of its items; existing data is kept, with no price.

---

### Epic 2: Packing Checklist (My Packs)
*Goal: Enable the hiker to keep several backpacks/packs, fill each from the Gear Locker, and track packing progress in real time.*

* **US 2.1 – Manage Multiple Packs:** As a hiker, I want to create, name (with an optional subtitle/description), view, edit, switch between, and delete multiple packs, so that I can plan different trips separately.
  * *Acceptance Criteria:* My Packs lists every pack as a card with its name, description, item count, total weight, base weight and a category weight breakdown bar; opening a card switches to that pack; deleting a pack asks for confirmation and does not delete any gear; packs persist across app restarts.
* **US 2.2 – Select Gear for a Pack:** As a hiker, I want to select items from my Gear Locker for a pack, so that I do not have to re-enter item weights manually.
  * *Acceptance Criteria:* User can toggle which gear items belong to each pack; one item can be in several packs. While adding gear to a pack, category pills (All plus the 7 categories, in their colors) and a search field narrow the list.
* **US 2.3 – Interactive Packing Check-off:** As a hiker, I want to check off items as I physically put them into my backpack and see a live counter of "Packed Weight vs. Planned Weight", so that I don't forget anything before leaving.
  * *Acceptance Criteria:* Toggling a checkbox updates packed item count and packed weight in real time; each pack keeps its own packed state offline. Inside a pack, a diacritic-insensitive search (name, brand, notes), category pills (All plus the 7 categories) and All / Unpacked / Packed pills narrow the checklist without changing the totals.

* **US 2.4 – Search Packs:** As a hiker, I want to search my packs, so that I can find the right one when I have many.
  * *Acceptance Criteria:* A search field filters packs in real time by name or description.

---

### Epic 3: Sidequest Generator & Photo Journal
*Goal: Add gamification to hikes and save visual proof of completed challenges.*

* **US 3.1 – Generate & Reroll Sidequest:** As a hiker, I want to generate a random backpacking challenge from a built-in catalog of Slovak Carpathian destinations (with an option to reroll), so that I have a fun optional goal for my next overnight hike or ridge traverse.
  * *Acceptance Criteria:* Tapping "Generate Quest" displays a random quest with its title, description, destination, mountain range, elevation, approximate distance, duration and difficulty, plus any access or safety note; tapping "Reroll" picks a different quest; user can accept one active quest.
* **US 3.2 – Complete Quest with Photo:** As a hiker, I want to take a photo using my phone's camera (or pick from gallery) to prove I completed the active sidequest, so that I can log the achievement.
  * *Acceptance Criteria:* Completing a quest opens the camera/image picker, attaches the current date/time (and optional GPS coordinates if permission is granted), lets the hiker optionally link the pack used, and saves the entry.
* **US 3.3 – View Photo Journal:** As a hiker, I want to browse a chronological journal of my completed sidequests with their photos, timestamps, and optional notes, so that I can revisit my trail memories offline.
  * *Acceptance Criteria:* Journal displays saved cards with thumbnail image, quest title, date, and optional coordinates; entries persist across app restarts. Opening an entry shows everything saved with it: photo, date, note, coordinates, mountain range and region, the linked pack with its total weight, and, for a sidequest, its difficulty, elevation, distance and duration.

* **US 3.4 – Add, Edit & Delete Journal Entries:** As a hiker, I want to correct or remove a journal entry, and add one that is not tied to a sidequest, so that my journal stays accurate and complete.
  * *Acceptance Criteria:* The journal form is pre-filled with the entry's title, linked sidequest, date and time, notes, linked pack and photo; each can be changed, and the photo replaced or removed; changes persist. A new standalone entry needs only a title and a date. Deleting asks for confirmation and removes the entry and its photo file. Deleting a pack keeps its journal entries.
* **US 3.5 – Search & Filter the Journal:** As a hiker, I want to search and filter my journal, so that I can find a particular memory.
  * *Acceptance Criteria:* A search field filters by title, mountain range or region, or note text; pills offer All, With Photo, Sidequests and Standalone, with optional mountain range and pack filters; all apply together and the list stays newest first.

---

#### Sidequest Catalog: Slovak Carpathians
The catalog emphasizes lower and mid-elevation ranges suited to multi-day backpacking, ridge traverses and overnight hikes, alongside classic higher peaks. Difficulty runs from easy overnighters to multi-day ridge traverses. Each destination has one quest.

* **Western & Central lower/mid Carpathians (15):** Malé Karpaty (Záruby, Vápenná), Biele Karpaty (Veľká Javorina, Vršatec), Považský Inovec (Inovec, Tematín), Strážovské vrchy (Strážov, Vápeč), Javorníky (Veľký Javorník), Tribeč (Veľký Tribeč), Vtáčnik (Vtáčnik), Štiavnické vrchy (Sitno), Kremnické vrchy (Skalka, Flochová), Poľana (Poľana).
* **Eastern & Southern lower/mid Carpathians (9):** Muránska planina (Fabova hoľa), Slovenský raj (Tomášovský výhľad, Suchá Belá), Slovenský kras (Zádielska tiesňava), Volovské vrchy (Kojšovská hoľa), Čergov (Minčol), Slanské vrchy (Šimonka), Vihorlatské vrchy (Sninský kameň), Poloniny (Kremenec).
* **Higher ranges & classic peaks (11):** Vysoké Tatry (Kriváň, Kôprovský štít), Nízke Tatry (Ďumbier, Kráľova hoľa), Malá Fatra (Veľký Rozsutec, Veľký Kriváň), Veľká Fatra (Ostredok, Ploská), Chočské vrchy (Veľký Choč), Oravské & Kysucké Beskydy (Babia hora, Veľká Rača).

---

### Step 12 additions: Custom Sidequests, Pack Tools, Progress & Identity
* **US 3.6 – Custom Sidequests:** As a hiker, I want to create, edit and delete my own sidequests, so that the generator includes the trips I care about.
  * *Acceptance Criteria:* **+ Custom Sidequest** on Sidequests opens a form (title, mountain range and region, elevation in m, distance in km and duration in days, difficulty, description). Custom quests are stored on the phone, join the generator, and can be edited or deleted. The bundled quests cannot be changed. Past journal entries keep their information after a quest is deleted.
* **US 2.5 – Duplicate Pack:** A pack can be copied as "<name> (Copy)" with the same gear, all unchecked.
* **US 2.6 – Uncheck All:** After a hike, one action unchecks every item in a pack.
* **US 2.7 – Pack Notes:** A pack has optional notes and reminders (e.g. charge the powerbank, buy fuel).
* **App identity:** The installed app is named **BackQuest**, with its own launcher icon and splash screen.

---

### Epic 4: Settings & Backup
* **US 4.1 – Settings:** As a hiker, I want to set how the app looks and behaves, so that it fits the way I pack.
  * *Acceptance Criteria:* A top-right `⋮` button on the four main tabs opens **Settings**. It offers: dark mode, group gear by category, pin summary cards; weight format (`kg and g`, `Grams only`, `lb and oz`), pack order (alphabetical, heaviest, lightest, newest), gear view (standard or compact), packing mode (checklist or edit), currency (`€`, `$`, `£`, `Kč`; the symbol only, no conversion); default gear categories for adding gear to a pack. Settings survive restarts. Every feature is unlocked.
* **US 4.2 – Full Backup:** As a hiker changing phones, I want to export everything, including photos, to one file, so that I lose nothing.
  * *Acceptance Criteria:* One backup file holds all gear, packs, the active quest, journal entries, settings and every referenced photo, and is offered through the system share sheet. Works offline.
* **US 4.3 – Restore:** As a hiker on a new phone, I want to import that file, so that everything appears as before.
  * *Acceptance Criteria:* The user picks the file and confirms that it replaces the data on this phone. All records and photos are restored. A damaged or unsupported file, or a failure part-way, changes nothing.

---

### Navigation & Visual Style
A floating bottom navigation bar offers **My Packs**, **Gear Locker**, a center **+** quick-add button (new pack, gear item or journal entry), **Sidequests** and **Journal**. The app uses a light theme with teal/sage pill headers and rounded cards, with an optional dark teal/slate theme.

---

## 4. Constraints
* **Target Platform:** Android (tested via Expo Go / Android Emulator).
* **Tech Stack:** React Native + Expo SDK (TypeScript).
* **Language:** English (all UI labels, quests, code, and documentation). Slovak place names keep their original spelling and diacritics.
* **Units:** Stored in grams; shown metric by default, with pounds and ounces as a display option. Weight entry stays in `g` or `kg`.
* **Offline-First:** 100% of core features (gear CRUD, checklists, quest generation, camera capture, and local persistence) must work without an internet connection.

## 5. Out of Scope (Non-Goals for v1)
* **User Accounts & Cloud Sync:** Intentionally excluded in v1 because mountain trails lack reliable connectivity and local storage removes backend complexity.
* **Interactive Maps & Route Navigation:** Excluded to avoid duplicating dedicated GPS navigation apps (e.g., Mapy.cz, AllTrails) and keep scope focused.
* **Social Sharing & Public Feeds:** Excluded because multi-user feeds require server moderation and authentication. This includes discovering other people's gear or packs.
* **Budgets & Spending History:** Excluded to focus on pack weight and trail experience. (An optional price per item and value totals are in scope, see US 1.5.)

## 6. Resolved Decisions (Formerly Open Questions)
1. **How are sidequests generated?** From a curated, offline JSON catalog of 35 Slovak Carpathian backpacking challenges bundled inside the app (no external AI API required offline).
2. **What happens if GPS permission is denied when completing a quest?** The app still saves the photo journal entry with the date and time, gracefully omitting coordinates instead of blocking the user.
3. **Where are captured photos stored?** Copied to the app's persistent local document directory (`expo-file-system`) so they do not disappear if cache is cleared.