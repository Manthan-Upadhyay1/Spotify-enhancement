# Resonance Studio

A full-stack MERN + GSAP prototype demonstrating targeted UX improvements over Spotify:

1. **Smart Library & Playlist Manager**
   - Nested folders (`parentId` + materialized `ancestors`) and color-coded `#tags`
   - Rule-based **Smart Playlists** with live preview & whitelist-compiled MongoDB filters
   - Multi-select **Bulk Action Toolbar** (Move, Copy, Tag, Queue, Remove)
   - **Duplicate & Version Inspector** (exact matches + shared ISRC detection)
   - **10-second server-backed Undo** (`ActionLog` + soft-delete restoration)
   - Fractional-indexing drag-and-drop reordering (`dnd-kit`) and collaborative voting

2. **Intelligent Queue & Session Manager**
   - Visually separated **Now Playing**, **Up Next (Manual)**, and **Next From Context**
   - **Queue Replacement Protection** dialog (*Keep Up Next*, *Save to History & Replace*, *Replace*)
   - Restorable **Queue History** snapshots and **Save Queue as Playlist**
   - Real-time multi-device sync over **Socket.io** with optimistic `version` conflict control
   - Route scroll restoration

3. **Customizable Home & Mood Discovery**
   - Reorderable / hideable Home sections saved per user
   - Mood & BPM / Genre / Year / Library-scoped search

---

## Running Locally

### 1. Start MongoDB
```powershell
mkdir -Force .data\mongo
& "C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe" --dbpath "d:\FSD ETE\.data\mongo" --port 27017
```

### 2. Seed Demo Data & Audio Grooves
```powershell
npm run seed
```
Demo accounts (password `demo1234`):
- `alex` / `alex@resonance.app` (main curated library)
- `maya` / `maya@resonance.app` (collaborator on *Friday Night Roadtrip*)

### 3. Start Backend & Frontend Dev Servers
```powershell
npm run dev
```
Open **http://localhost:5173**
