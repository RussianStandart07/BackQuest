# BackQuest

## Problem Statement
Backpackers and solo hikers lack a simple offline tool to accurately track the weight of their gear while packing, and they often miss a layer of gamification and lightweight memory-keeping during their trips.

## Target Users
* **Beginner & Recreational Hikers:** Need a clear overview of the gear they already own and what they still need to pack for multi-day trips.
* **Lightweight / Ultralight Backpackers:** Track the exact weight of every item in grams to optimize their total pack weight (*Base Weight*).
* **Adventure-Seeking Hikers:** Want to spice up regular hikes by completing small, randomized outdoor challenges (sidequests) and building a personal photo journal.

## Solution – MVP (Minimum Viable Product)
The first functional version of **BackQuest** for Android will work completely offline and focus on three connected core modules:

1. **Gear Locker (Gear Inventory):**
   * Add, edit, and delete gear items (name, category such as *Shelter, Sleep System, Cooking, Clothing, Electronics*, weight entered in g or kg, and weight type: *Base Weight / Consumable / Worn*), with optional brand, notes, and photo.
   * Automatic calculation of total gear weight and breakdown by category.
2. **My Packs (Packing Checklists):**
   * Create, name (with an optional subtitle/description), view, edit, switch between, and delete multiple backpacks/packs.
   * Select items from the Gear Locker into each pack; each pack shows its item count, total weight, and a category weight breakdown bar.
   * Interactive checklist per pack to mark items as packed with a live calculation of current packed weight vs. total planned weight.
3. **Sidequest Generator & Photo Journal:**
   * Generate a random outdoor challenge from a built-in prompt pool (e.g., *"Brew a hot drink at a scenic viewpoint"*, *"Capture the sunset from a ridge"*, *"Find the oldest tree along the trail"*) with options to accept or reroll the quest.
   * Take a photo of the completed sidequest directly in the app using the device camera, automatically attaching the date/time (and optional GPS coordinates), and save the entry into a local photo journal.

**Navigation:** a floating bottom bar with *My Packs*, *Gear Locker*, a center *+* quick-add button, *Sidequests*, and *Journal*. Light theme (with an optional dark theme) with teal/sage pill headers and rounded cards.

## Non-Goals (Out of Scope for MVP) – and Why
* **User Accounts & Cloud Sync:** Require backend infrastructure and reliable internet connectivity, which is often unavailable in the mountains. Local device storage is sufficient for a single user and keeps the MVP lean.
* **Interactive Route Planner & Offline Maps:** Building custom navigation and map layers would far exceed the MVP timeline and duplicate dedicated navigation apps.
* **Social Feed & User Sharing:** Adding profiles, comments, and public feeds requires server logic and content moderation, which are not core to solving the primary problem.
* **Gear Wear Tracking & Budget Management:** Each gear item can carry an optional price in EUR, with value totals; budgets, spending history and lifecycle tracking stay out of scope.

## Tech Stack
* **Target Platform:** Android
* **Framework & Language:** React Native + Expo (SDK with TypeScript) – enables rapid development, clean access to native device APIs, and instant testing on a physical Android phone via Expo Go.
* **Local Storage:** `expo-sqlite` (or `@react-native-async-storage/async-storage`) for storing gear inventory, checklists, and journal entries; `expo-file-system` for persistent local storage of captured photos.
* **Hardware APIs:** `expo-image-picker` / `expo-camera` (capturing photos upon completing a sidequest) and `expo-location` (recording GPS coordinates for journal entries).
* **Development & Version Control:** Visual Studio Code, Node.js, Git, and GitHub.