/* ==========================================================================
   ABIBABU World — Modern R&D City Framed by Ukrainian Golden Wheat Fields
   Supports two responsive orientations of the exact same 6-building city:
   - Landscape (desktop / wide screens): 3x2 blocks (37x24), left & right exits
   - Portrait  (mobile / tall screens):  2x3 blocks (26x34, rotated 90° CW),
                                         top & bottom exits while keeping all
                                         buildings, signs, and characters upright.
   ========================================================================== */

window.ABIBABU_WORLD = window.ABIBABU_WORLD || {};

(function () {
  "use strict";

  const TILE_SIZE = 32;

  // Shared thematic metadata for the 6 HD buildings (position is supplied per orientation)
  const BUILDING_DEFS = {
    sto: {
      id: "sto",
      fx: "garage",
      icon: "wrench",
      sprite: "./assets/buildings/sto.png",
      w: 5,
      h: 3,
      visualWidthTiles: 6.3,
      color: "#e54d42",
      sign: {
        lines: ["AUTOMOTIVE SERVICES"],
        iconSprite: "./assets/buildings/icons/sto-icon.png",
        iconOverflow: 1.24,
        rx: 26 / 320,
        ry: 68 / 207,
        rw: 268 / 320,
        rh: 32 / 207,
        bg: "#1b1f27",
        glow: "#ff5c45",
        accent: "#e54d42",
        text: "#f7efe4",
      },
    },
    ems: {
      id: "ems",
      fx: "energy",
      icon: "bolt",
      sprite: "./assets/buildings/ems.png",
      w: 5,
      h: 3,
      visualWidthTiles: 5.8,
      color: "#2ec4b6",
      sign: {
        lines: ["ENERGY MANAGEMENT", "SYSTEMS"],
        iconSprite: "./assets/buildings/icons/ems-icon.png",
        iconOverflow: 0.92,
        rx: 30 / 320,
        ry: 131 / 265,
        rw: 260 / 320,
        rh: 32 / 265,
        bg: "#15252d",
        glow: "#48f2a8",
        accent: "#2ec4b6",
        text: "#ebfbf7",
      },
    },
    blockchain: {
      id: "blockchain",
      fx: "crypto",
      icon: "chain",
      sprite: "./assets/buildings/blockchain.png",
      w: 5,
      h: 3,
      visualWidthTiles: 5.55,
      color: "#9b72ff",
      sign: {
        lines: ["BLOCKCHAIN"],
        iconSprite: "./assets/buildings/icons/blockchain-icon.png",
        iconOverflow: 1.06,
        rx: 68 / 320,
        ry: 95 / 289,
        rw: 184 / 320,
        rh: 28 / 289,
        bg: "#141625",
        glow: "#b488ff",
        accent: "#9b72ff",
        text: "#eee9ff",
      },
    },
    postal: {
      id: "postal",
      fx: "postal",
      icon: "mail",
      sprite: "./assets/buildings/postal.png",
      w: 5,
      h: 3,
      visualWidthTiles: 6.2,
      color: "#f4b942",
      sign: {
        lines: ["POSTAL SERVICES"],
        iconSprite: "./assets/buildings/icons/postal-icon.png",
        iconOverflow: 1.04,
        rx: 50 / 320,
        ry: 103 / 220,
        rw: 220 / 320,
        rh: 28 / 220,
        bg: "#162340",
        glow: "#ffd258",
        accent: "#f4b942",
        text: "#fff6dc",
      },
    },
    workshop: {
      id: "workshop",
      fx: "hardware",
      icon: "chip",
      sprite: "./assets/buildings/workshop.png",
      w: 5,
      h: 3,
      visualWidthTiles: 6.0,
      color: "#ff7a3d",
      sign: {
        lines: ["HARDWARE WORKSHOP"],
        iconSprite: "./assets/buildings/icons/workshop-icon.png",
        iconOverflow: 1.04,
        rx: 28 / 320,
        ry: 95 / 234,
        rw: 264 / 320,
        rh: 32 / 234,
        bg: "#171d26",
        glow: "#ff944d",
        accent: "#ff7a3d",
        text: "#f9efe4",
      },
    },
    contact: {
      id: "contact",
      fx: "signal",
      icon: "signal",
      sprite: "./assets/buildings/contact.png",
      w: 5,
      h: 3,
      visualWidthTiles: 5.7,
      color: "#4ea8de",
      sign: {
        lines: ["CONTACT CENTER"],
        iconSprite: "./assets/buildings/icons/contact-icon.png",
        iconOverflow: 0.92,
        rx: 44 / 320,
        ry: 117 / 273,
        rw: 208 / 320,
        rh: 28 / 273,
        bg: "#1a2333",
        glow: "#68c6ff",
        accent: "#4ea8de",
        text: "#edf5fc",
      },
    },
  };

  function buildLayout(cfg) {
    const { orientation, COLS, ROWS, PLAY_BOUNDS, ROAD_BOUNDS, ROADS, BLOCK_SLOTS, NPCS, PLAYER_SPAWN } = cfg;

    const solid = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => false));

    function setSolidRect(x1, y1, x2, y2, val = true) {
      for (let y = y1; y <= y2; y++) {
        for (let x = x1; x <= x2; x++) {
          if (x >= 0 && x < COLS && y >= 0 && y < ROWS) solid[y][x] = val;
        }
      }
    }

    // Dense golden wheat perimeter & off-map exits are solid so player stays inside the district
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (x < PLAY_BOUNDS.minX || x > PLAY_BOUNDS.maxX || y < PLAY_BOUNDS.minY || y > PLAY_BOUNDS.maxY) {
          solid[y][x] = true;
        }
      }
    }

    const BLOCKS = BLOCK_SLOTS.map(({ x, y }) => ({ x, y, w: 7, h: 6 }));

    // Each building sits on a 7x6 block with a 5x3 footprint:
    // 1 walkable sidewalk row behind, 2 rows in front, 1 col on each side.
    const BUILDINGS = BLOCK_SLOTS.map(({ id, x: bx, y: by }) => {
      const def = BUILDING_DEFS[id];
      const x = bx + 1;
      const y = by + 1;
      return {
        ...def,
        x,
        y,
        doors: [{ x: x + 2, y: y + 2 }],
        front: { x: x + 2, y: y + 3 },
      };
    });

    // Solid building footprints (leaving door tile walkable to enter)
    for (const b of BUILDINGS) {
      setSolidRect(b.x, b.y, b.x + b.w - 1, b.y + b.h - 1, true);
      for (const d of b.doors) solid[d.y][d.x] = false;
    }

    return {
      orientation,
      COLS,
      ROWS,
      TILE_SIZE,
      PLAY_BOUNDS,
      ROAD_BOUNDS,
      ROADS,
      BLOCKS,
      BG_BLOCKS: [],
      BG_BUILDINGS: [],
      BUILDINGS,
      solid,
      NPCS,
      PLAYER_SPAWN,
      PLAYER_CHAR_ROW: 7,
    };
  }

  // -------------------------------------------------------------------------
  // 1. Landscape Layout (Desktop / Wide Screens) — 3x2 Blocks, Left & Right Exits
  // -------------------------------------------------------------------------
  const landscape = buildLayout({
    orientation: "landscape",
    COLS: 37,
    ROWS: 24,
    PLAY_BOUNDS: { minX: 3, maxX: 33, minY: 2, maxY: 21 },
    ROAD_BOUNDS: { minX: 4, maxX: 32, minY: 3, maxY: 20 },
    ROADS: {
      vertical: [4, 13, 22, 31],
      horizontal: [3, 11, 19],
      exitRows: [11], // Exits from the city to the left and right (y=11..12)
      exitCols: [],
    },
    BLOCK_SLOTS: [
      // North Row (y: 5..10)
      { id: "sto", x: 6, y: 5 },
      { id: "ems", x: 15, y: 5 },
      { id: "blockchain", x: 24, y: 5 },
      // South Row (y: 13..18)
      { id: "postal", x: 6, y: 13 },
      { id: "workshop", x: 15, y: 13 },
      { id: "contact", x: 24, y: 13 },
    ],
    NPCS: [
      {
        id: "sam",
        charRow: 8,
        accent: "#e54d42",
        startX: 12,
        startY: 10,
        bounds: { minX: 4, maxX: 21, minY: 3, maxY: 12 },
      },
      {
        id: "dek",
        charRow: 9,
        accent: "#9b72ff",
        startX: 24,
        startY: 10,
        bounds: { minX: 15, maxX: 32, minY: 3, maxY: 12 },
      },
      {
        id: "nik",
        charRow: 10,
        accent: "#4ea8de",
        startX: 18,
        startY: 18,
        bounds: { minX: 4, maxX: 32, minY: 12, maxY: 21 },
      },
    ],
    PLAYER_SPAWN: { x: 18, y: 11 },
  });

  // -------------------------------------------------------------------------
  // 2. Portrait Layout (Mobile / Tall Screens) — Rotated 90° CW: 2x3 Blocks, Up & Down Exits
  // -------------------------------------------------------------------------
  const portrait = buildLayout({
    orientation: "portrait",
    COLS: 26,
    ROWS: 34,
    PLAY_BOUNDS: { minX: 2, maxX: 23, minY: 3, maxY: 30 },
    ROAD_BOUNDS: { minX: 3, maxX: 22, minY: 4, maxY: 29 },
    ROADS: {
      vertical: [3, 12, 21],
      horizontal: [4, 12, 20, 28],
      exitRows: [],
      exitCols: [12], // Exits from the city UP and DOWN (x=12..13)
    },
    BLOCK_SLOTS: [
      // Row 1 (y: 6..11) — West: Postal, East: STO
      { id: "postal", x: 5, y: 6 },
      { id: "sto", x: 14, y: 6 },
      // Row 2 (y: 14..19) — West: Workshop, East: EMS
      { id: "workshop", x: 5, y: 14 },
      { id: "ems", x: 14, y: 14 },
      // Row 3 (y: 22..27) — West: Contact, East: Blockchain
      { id: "contact", x: 5, y: 22 },
      { id: "blockchain", x: 14, y: 22 },
    ],
    NPCS: [
      {
        id: "sam",
        charRow: 8,
        accent: "#e54d42",
        startX: 13,
        startY: 11,
        bounds: { minX: 12, maxX: 22, minY: 4, maxY: 21 },
      },
      {
        id: "dek",
        charRow: 9,
        accent: "#9b72ff",
        startX: 13,
        startY: 21,
        bounds: { minX: 12, maxX: 22, minY: 12, maxY: 29 },
      },
      {
        id: "nik",
        charRow: 10,
        accent: "#4ea8de",
        startX: 11,
        startY: 18,
        bounds: { minX: 3, maxX: 13, minY: 4, maxY: 29 },
      },
    ],
    PLAYER_SPAWN: { x: 12, y: 16 },
  });

  window.ABIBABU_WORLD.LAYOUTS = { landscape, portrait };
  window.ABIBABU_WORLD.MAP = landscape;
})();
