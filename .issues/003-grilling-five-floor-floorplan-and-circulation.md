---
id: "003"
parent: "000"
title: "Design the 5-floor Blackwood Estate floorplan and vertical circulation"
labels: ["wayfinder:grilling"]
status: closed
assignee: "coordinator"
blocked_by: ["001"]
---

## Question

What is the exact room-by-room layout across all 5 levels (**Basement + Ground Floor + Floors 1, 2, and 3**, ~30–35 rooms total, ~20× larger footprint) and how do vertical connections work (main grand staircase, servants' back stairs, basement cellar stairs, locked/shortcut doors, hiding spots per floor) so navigation feels atmospheric, readable, and Stalker-navigable?

## Resolution

- **Asymmetric 5-Floor Manor (31 rooms total)**:
  - **Basement (B1 — 7 rooms, wide)**: Root Cellar, Coal & Boiler Room, Sub-Floor Crawlspace, Wine & Canning Vault, Butcher's Cold Storage, Cistern & Pump Room, Padlocked Crypt Threshold (Act II exit).
  - **Ground Floor (GF — 8 rooms, wide)**: Entrance Porch & Foyer (Spawn), Grand Hall & Staircase, Overgrown Dining Parlor, Butcher's Kitchen, Pantry & Cellar Landing, Servants' Quarters & Back Stairs, Drawing Room / Conservatory, Mudroom & Back Veranda.
  - **Floor 1 (F1 — 6 rooms, medium)**: F1 Gallery Landing, Master Study, Library & Archive, East Hallway & Back Stairs, Guest Bedroom, Sitting Room / Parlor.
  - **Floor 2 (F2 — 6 rooms, medium)**: F2 Upper Landing, Master Bedroom, Nursery, Linen & Sewing Room, East Service Landing, Trophy & Portrait Hall.
  - **Floor 3 / Attic (F3 — 4 rooms, compact)**: Attic Stairwell Landing, Dusty Attic Storage, Bell-Tower Lookout, Occult Ritual Study.
- **Vertical Circulation (Dual-Stairwell Loop + Chute)**:
  - **Grand Staircase** (central spine): Ground ↔ F1 ↔ F2.
  - **Servants' Back Stairs** (East wing): B1 ↔ GF ↔ F1 ↔ F2 ↔ F3.
  - **Cellar Stone Stairs** (West wing): B1 ↔ GF.
  - **Laundry/Coal Chute** (one-way panic drop): F3 → B1 (Cistern & Pump Room).
- **Hiding Spots**: 1–2 uniquely-named wardrobes/lockers per floor (fixing the `WardrobeFrame` ID collision).
