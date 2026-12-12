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

* **US 1.1 – Add Gear Item:** As a hiker, I want to add a new gear item with a name, category (*Shelter, Sleep System, Cooking, Clothing, Electronics, Other*), weight, and weight classification (*Base Weight, Consumable, Worn*), optionally with a brand, notes and a photo, so that I know everything I own.
  * *Acceptance Criteria:* Form validates non-empty name and numeric weight > 0; weight can be entered in g or kg and is stored in grams; brand, notes and photo (camera or gallery) are optional; saved item immediately appears in the Gear Locker and persists across app restarts.
* **US 1.2 – View Weight Breakdown:** As a hiker, I want to see my total Base Weight, Consumable Weight, and Worn Weight automatically summed up and grouped by category, so that I can analyze my pack load.
  * *Acceptance Criteria:* Totals recalculate instantly in grams (and kg) whenever an item is added, edited, or deleted. A category summary also shows the number of items per category.
* **US 1.3 – Edit & Delete Gear Item:** As a hiker, I want to edit details or delete an existing gear item, so that my inventory stays accurate when I replace gear.
  * *Acceptance Criteria:* Updating or deleting an item updates the Gear Locker and the totals of every pack that contains it immediately.

---

### Epic 2: Packing Checklist (My Packs)
*Goal: Enable the hiker to keep several backpacks/packs, fill each from the Gear Locker, and track packing progress in real time.*

* **US 2.1 – Manage Multiple Packs:** As a hiker, I want to create, name (with an optional subtitle/description), view, edit, switch between, and delete multiple packs, so that I can plan different trips separately.
  * *Acceptance Criteria:* My Packs lists every pack as a card with its name, description, item count, total weight, base weight and a category weight breakdown bar; opening a card switches to that pack; deleting a pack asks for confirmation and does not delete any gear; packs persist across app restarts.
* **US 2.2 – Select Gear for a Pack:** As a hiker, I want to select items from my Gear Locker for a pack, so that I do not have to re-enter item weights manually.
  * *Acceptance Criteria:* User can toggle which gear items belong to each pack; one item can be in several packs.
* **US 2.3 – Interactive Packing Check-off:** As a hiker, I want to check off items as I physically put them into my backpack and see a live counter of "Packed Weight vs. Planned Weight", so that I don't forget anything before leaving.
  * *Acceptance Criteria:* Toggling a checkbox updates packed item count and packed weight in real time; each pack keeps its own packed state offline.

---

### Epic 3: Sidequest Generator & Photo Journal
*Goal: Add gamification to hikes and save visual proof of completed challenges.*

* **US 3.1 – Generate & Reroll Sidequest:** As a hiker, I want to generate a random outdoor challenge from a built-in pool of quests (with an option to reroll), so that I have a fun optional goal during my hike.
  * *Acceptance Criteria:* Tapping "Generate Quest" displays a random quest title and description; tapping "Reroll" picks a different quest; user can accept one active quest.
* **US 3.2 – Complete Quest with Photo:** As a hiker, I want to take a photo using my phone's camera (or pick from gallery) to prove I completed the active sidequest, so that I can log the achievement.
  * *Acceptance Criteria:* Completing a quest opens the camera/image picker, attaches the current date/time (and optional GPS coordinates if permission is granted), and saves the entry.
* **US 3.3 – View Photo Journal:** As a hiker, I want to browse a chronological journal of my completed sidequests with their photos, timestamps, and optional notes, so that I can revisit my trail memories offline.
  * *Acceptance Criteria:* Journal displays saved cards with thumbnail image, quest title, date, and optional coordinates; entries persist across app restarts.

---

### Navigation & Visual Style
A floating bottom navigation bar offers **My Packs**, **Gear Locker**, a center **+** quick-add button (new pack or new gear item), **Sidequests** and **Journal**. The app uses a light theme with teal/sage pill headers and rounded cards.

---

## 4. Constraints
* **Target Platform:** Android (tested via Expo Go / Android Emulator).
* **Tech Stack:** React Native + Expo SDK (TypeScript).
* **Language:** English (all UI labels, quests, code, and documentation).
* **Units:** Metric system (grams `g` and kilograms `kg`).
* **Offline-First:** 100% of core features (gear CRUD, checklists, quest generation, camera capture, and local persistence) must work without an internet connection.

## 5. Out of Scope (Non-Goals for v1)
* **User Accounts & Cloud Sync:** Intentionally excluded in v1 because mountain trails lack reliable connectivity and local storage removes backend complexity.
* **Interactive Maps & Route Navigation:** Excluded to avoid duplicating dedicated GPS navigation apps (e.g., Mapy.cz, AllTrails) and keep scope focused.
* **Social Sharing & Public Feeds:** Excluded because multi-user feeds require server moderation and authentication. This includes discovering other people's gear or packs.
* **Gear Cost / Financial Tracking:** Excluded to focus strictly on pack weight and trail experience.

## 6. Resolved Decisions (Formerly Open Questions)
1. **How are sidequests generated?** From a curated, offline JSON pool of 20+ outdoor challenges bundled inside the app (no external AI API required offline).
2. **What happens if GPS permission is denied when completing a quest?** The app still saves the photo journal entry with the date and time, gracefully omitting coordinates instead of blocking the user.
3. **Where are captured photos stored?** Copied to the app's persistent local document directory (`expo-file-system`) so they do not disappear if cache is cleared.