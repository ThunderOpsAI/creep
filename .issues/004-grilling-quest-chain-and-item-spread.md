---
id: "004"
parent: "000"
title: "Design the Act I quest chain, side quests, and item spread (0-1 per room)"
labels: ["wayfinder:grilling"]
status: closed
assignee: "coordinator"
blocked_by: ["001", "003"]
---

## Question

What is the exact multi-step main escape quest (e.g., power/fuses, wing keys/padlock, breaker/altar unlock) and 1–2 optional side quests, and how is every interactive item (fuses, keys, lore notes, batteries, decoys, hiding wardrobes) assigned across the ~30–35 rooms so there is at most 0–1 interactive item per room?

## Resolution

- **Main Escape Quest (3-Phase Escalating Loop)**:
  1. **Phase 1**: Find `Servants' Key` (`Servants' Quarters`, GF) to unlock upper Back Stairs/Study + collect **4 Fuses** (`Butcher's Cold Storage` B1, `Overgrown Dining Parlor` GF, `Library & Archive` F1, `Nursery` F2).
  2. **Phase 2**: Restore power at `Main Breaker / Fusebox` (`Coal & Boiler Room`, B1), turning on estate emergency lighting and unlocking the mag-locked `Occult Ritual Study` (F3).
  3. **Phase 3**: Retrieve `Crypt Code Half #1` (`Master Bedroom`, F2) and `Crypt Code Half #2` (`Occult Ritual Study`, F3), then unlock `Crypt Padlock & Exit` (`Padlocked Crypt Threshold`, B1) to enter Act II.
- **2 Optional Side Quests**:
  - **Blackwood Lore**: 4 optional Lore Notes (`Wine & Canning Vault` B1, `Conservatory` GF, `Guest Bedroom` F1, `Bell-Tower Lookout` F3).
  - **Master Safe & Shortcut**: Find `Brass Safe Key` (`Trophy & Portrait Hall`, F2) to open `Wall Safe` (`Master Study`, F1) for an Occult Ward + Battery + shortcut latch.
- **0–1 Interactive Item Per Room (31 rooms total)**:
  - **Hiding (5)**: `Root Cellar` (B1), `Mudroom` (GF), `East Hallway` (F1), `Linen & Sewing Room` (F2), `Dusty Attic Storage` (F3).
  - **Sound Decoys (4)**: `Entrance Foyer` (GF, Phone), `Butcher's Kitchen` (GF, Sink), `Sitting Room` (F1, CRT TV), `Cistern & Pump Room` (B1, Steam Valve).
  - **Batteries (2)**: `Pantry` (GF), `East Service Landing` (F2).
  - **Chute (1)**: `Attic Stairwell Landing` (F3 → B1 Cistern).
  - **Connectors/Empty (4)**: `Sub-Floor Crawlspace` (B1), `Grand Hall` (GF), `F1 Gallery Landing` (F1), `F2 Upper Landing` (F2).
