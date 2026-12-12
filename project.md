# BackQuest

## Problem Statement
Backpackers and solo hikers lack a simple offline tool to accurately track the weight of their gear while packing, and they often miss a layer of gamification and lightweight memory-keeping during their trips.

## Target Users
* **Beginner & Recreational Hikers:** Need a clear overview of the gear they already own and what they still need to pack for multi-day trips.
* **Lightweight / Ultralight Backpackers:** Track the exact weight of every item in grams to optimize their total pack weight (*Base Weight*).
* **Adventure-Seeking Hikers:** Want to spice up regular hikes by completing small, randomized outdoor challenges (sidequests) and building a personal photo journal.

## Solution – MVP (Minimum Viable Product)
The first functional version of **BackQuest** for Android will work completely offline and focus on three connected core modules:

1. **Gear Log (Gear Inventory):**
   * Add, edit, and delete gear items (name, category such as *Shelter, Sleep System, Cooking, Clothing, Electronics*, weight in grams, and weight type: *Base Weight / Consumable / Worn*).
   * Automatic calculation of total gear weight and breakdown by category.
2. **Packing Checklist (Trip Loadout):**
   * Select specific items from the Gear Log to build a packing list for an upcoming trip.
   * Interactive checklist to mark items as packed with a live calculation of current packed weight vs. total planned weight.
3. **Sidequest Generator & Photo Journal:**
   * Generate a random outdoor challenge from a built-in prompt pool (e.g., *"Brew a hot drink at a scenic viewpoint"*, *"Capture the sunset from a ridge"*, *"Find the oldest tree along the trail"*) with options to accept or reroll the quest.
   * Take a photo of the completed sidequest directly in the app using the device camera, automatically attaching the date/time (and optional GPS coordinates), and save the entry into a local photo journal.

## Non-Goals (Out of Scope for MVP) – and Why
* **User Accounts & Cloud Sync:** Require backend infrastructure and reliable internet connectivity, which is often unavailable in the mountains. Local device storage is sufficient for a single user and keeps the MVP lean.
* **Interactive Route Planner & Offline Maps:** Building custom navigation and map layers would far exceed the MVP timeline and duplicate dedicated navigation apps.
* **Social Feed & User Sharing:** Adding profiles, comments, and public feeds requires server logic and content moderation, which are not core to solving the primary problem.
* **Gear Wear Tracking & Price/Budget Management:** The MVP focuses strictly on pack weight optimization and trail experiences rather than financial or lifecycle tracking.

## Tech Stack
* **Target Platform:** Android
* **Framework & Language:** React Native + Expo (SDK with TypeScript) – enables rapid development, clean access to native device APIs, and instant testing on a physical Android phone via Expo Go.
* **Local Storage:** `expo-sqlite` (or `@react-native-async-storage/async-storage`) for storing gear inventory, checklists, and journal entries; `expo-file-system` for persistent local storage of captured photos.
* **Hardware APIs:** `expo-image-picker` / `expo-camera` (capturing photos upon completing a sidequest) and `expo-location` (recording GPS coordinates for journal entries).
* **Development & Version Control:** Visual Studio Code, Node.js, Git, and GitHub.