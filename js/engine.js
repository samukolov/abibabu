/* ==========================================================================
   ABIBABU World — Minimalist Pastel City RPG Engine
   Focused architecture: uniform pastel buildings with floor counts,
   entrance logo+title signage (no roof tags), clean road/sidewalk grid,
   and non-walkable surrounding city continuation.
   ========================================================================== */

(function () {
  "use strict";

  const NS = window.ABIBABU_WORLD || {};
  const I18N = NS.I18N || {};
  const LAYOUTS = NS.LAYOUTS || (NS.MAP ? { landscape: NS.MAP, portrait: NS.MAP } : null);
  if (!LAYOUTS) return;

  function detectOrientation(w = window.innerWidth, h = window.innerHeight) {
    return h > w && w < 900 ? "portrait" : "landscape";
  }

  let activeOrientation = detectOrientation();
  let MAP = LAYOUTS[activeOrientation] || LAYOUTS.landscape;
  let { COLS, ROWS, TILE_SIZE, PLAY_BOUNDS, ROAD_BOUNDS, ROADS, BLOCKS, PARKS = [], PROPS = [], BUILDINGS, solid, NPCS } = MAP;

  function createNpcEntities(configs) {
    return configs.map((cfg) => ({
      ...cfg,
      tx: cfg.startX,
      ty: cfg.startY,
      px: cfg.startX * TILE_SIZE,
      py: cfg.startY * TILE_SIZE,
      fromX: cfg.startX,
      fromY: cfg.startY,
      toX: cfg.startX,
      toY: cfg.startY,
      moving: false,
      moveProgress: 0,
      speed: 2.1,
      dir: "down",
      stepCount: 0,
      waitTimer: 0.9 + Math.random() * 1.8,
    }));
  }

  const CHAR_DIR_BASE_COL = { down: 0, up: 3, left: 6, right: 9 };
  const DIR_VEC = {
    up: { dx: 0, dy: -1 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 },
  };
  const OPPOSITE_DIR = { up: "down", down: "up", left: "right", right: "left" };

  /* ------------------------------------------------------------------------
     State & Entities
     ------------------------------------------------------------------------ */

  const state = {
    lang: "uk",
    soundEnabled: false,
    groundDirty: true,
    regionMapDirty: true,
    hoverRegionTown: false,
    scale: 1.32,
    viewportW: window.innerWidth,
    viewportH: window.innerHeight,
    camX: 0,
    camY: 0,
    cameraFree: false,
    isPanning: false,
    camVelX: 0,
    camVelY: 0,
    hoverBuilding: null,
    hoverNpc: null,
    clickTarget: null,
    autoWalkBuildingId: null,
    autoWalkRetryTimer: 0,
    activeBuildingId: null,
    activeProjectIndex: 0,
    activeScreenIndex: 0,
    lightboxCaseId: null,
    lastAutoDraft: "",
    activeDialogue: null,
    doorCooldown: 0,
    time: 0,
  };

  const player = {
    tx: MAP.PLAYER_SPAWN.x,
    ty: MAP.PLAYER_SPAWN.y,
    px: MAP.PLAYER_SPAWN.x * TILE_SIZE,
    py: MAP.PLAYER_SPAWN.y * TILE_SIZE,
    fromX: MAP.PLAYER_SPAWN.x,
    fromY: MAP.PLAYER_SPAWN.y,
    toX: MAP.PLAYER_SPAWN.x,
    toY: MAP.PLAYER_SPAWN.y,
    moving: false,
    moveProgress: 0,
    speed: 5.5,
    dir: "up",
    stepCount: 0,
    path: [],
    charRow: MAP.PLAYER_CHAR_ROW,
  };

  let npcs = createNpcEntities(NPCS);

  const buildingOpacity = Object.fromEntries(BUILDINGS.map((b) => [b.id, 1]));
  const buildingSignGlow = Object.fromEntries(BUILDINGS.map((b) => [b.id, 0]));

  const keysHeld = new Set();
  const joystick = {
    primary: null,
    secondary: null,
    isDiagonal: false,
    reset: null,
  };

  /* ------------------------------------------------------------------------
     DOM & Image Preloader + Cached Offscreen City Ground
     ------------------------------------------------------------------------ */

  const canvas = document.getElementById("world-canvas");
  const ctx = canvas.getContext("2d");
  const minimapCanvas = document.getElementById("minimap-canvas");
  const minimapCtx = minimapCanvas ? minimapCanvas.getContext("2d") : null;
  const regionCanvas = document.getElementById("region-map-canvas");
  const regionCtx = regionCanvas ? regionCanvas.getContext("2d") : null;
  const portraitCanvas = document.getElementById("dialogue-portrait");
  const portraitCtx = portraitCanvas ? portraitCanvas.getContext("2d") : null;

  const RM_W = 960;
  const RM_H = 580;
  const RM_TOWN = { cx: 480, cy: 302, w: 124, h: 72 };
  const regionMapCache = document.createElement("canvas");
  let regionMapCacheDpr = 0;

  const groundCache = document.createElement("canvas");
  groundCache.width = COLS * TILE_SIZE;
  groundCache.height = ROWS * TILE_SIZE;
  const gCtx = groundCache.getContext("2d");

  const images = {};
  function loadImage(key, src) {
    const im = new Image();
    im.onload = () => {
      if (key.startsWith("tex_") || key.startsWith("bg_")) {
        state.groundDirty = true;
        state.regionMapDirty = true;
      }
    };
    im.src = src;
    images[key] = im;
    return im;
  }

  loadImage("tileset", "./assets/tilesets/modern-world.png");
  loadImage("tex_warm", "./assets/landscape/tex-paving-warm.png");
  loadImage("tex_asphalt", "./assets/landscape/tex-asphalt.png");
  loadImage("tex_wheat", "./assets/landscape/tex-wheat.png");
  loadImage("tex_shoulder", "./assets/landscape/tex-shoulder.png");
  loadImage("tex_lawn", "./assets/landscape/tex-lawn.png");
  loadImage("prop_tree", "./assets/props/tree.png");
  loadImage("prop_bench", "./assets/props/bench.png");

  for (const b of BUILDINGS) {
    loadImage(`b_${b.id}`, b.sprite);
    if (b.sign && b.sign.iconSprite) loadImage(`icon_${b.id}`, b.sign.iconSprite);
  }

  /* ------------------------------------------------------------------------
     Bake Minimalist Urban Grid Ground + Surrounding City Continuation
     ------------------------------------------------------------------------ */

  function fillTexturedRect(c, texImg, x, y, w, h, radius, tileScale = 0.72) {
    c.save();
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    c.clip();
    if (texImg && texImg.complete && texImg.naturalWidth > 0) {
      const pw = Math.round(texImg.naturalWidth * tileScale);
      const ph = Math.round(texImg.naturalHeight * tileScale);
      for (let py = Math.floor(y / ph) * ph; py < y + h; py += ph) {
        for (let px = Math.floor(x / pw) * pw; px < x + w; px += pw) {
          c.drawImage(texImg, px, py, pw, ph);
        }
      }
    } else {
      c.fillStyle = "#c8ccd2";
      c.fillRect(x, y, w, h);
    }
    c.restore();
  }

  function drawSidewalkBlock(c, blk, isBg = false) {
    const x = blk.x * TILE_SIZE;
    const y = blk.y * TILE_SIZE;
    const w = blk.w * TILE_SIZE;
    const h = blk.h * TILE_SIZE;
    const rad = 10;

    // Subtle curb drop shadow onto road
    c.save();
    c.fillStyle = "rgba(18, 22, 30, 0.34)";
    c.beginPath();
    c.roundRect(x + 2, y + 4, w, h, rad);
    c.fill();
    c.restore();

    fillTexturedRect(c, isBg ? images.tex_walk : images.tex_warm, x, y, w, h, rad, 0.7);

    // Subtle pastel-neutral desaturation wash on outer blocks
    if (isBg) {
      c.save();
      c.beginPath();
      c.roundRect(x, y, w, h, rad);
      c.fillStyle = "rgba(218, 222, 228, 0.35)";
      c.fill();
      c.restore();
    }

    // Crisp 3D stone curb outline
    c.save();
    c.beginPath();
    c.roundRect(x + 1, y + 1, w - 2, h - 2, rad);
    c.strokeStyle = isBg ? "rgba(240, 242, 246, 0.45)" : "rgba(255, 252, 246, 0.85)";
    c.lineWidth = 2;
    c.stroke();

    c.beginPath();
    c.roundRect(x, y, w, h, rad);
    c.strokeStyle = "rgba(42, 48, 58, 0.42)";
    c.lineWidth = 1.5;
    c.stroke();
    c.restore();
  }

  function drawWheatEdgeFringe(c, x1, y1, x2, y2, side) {
    // Organic dense golden wheat stalks + soft cast shadow at the boundary of the impassable wheat field
    c.save();
    const isHoriz = side === "top" || side === "bottom";
    const len = isHoriz ? x2 - x1 : y2 - y1;

    // 1. Soft cast shadow & dark soil undergrowth lip onto the rural shoulder / combine track edge
    if (side === "top") {
      const sg = c.createLinearGradient(0, y1 - 2, 0, y1 + 11);
      sg.addColorStop(0, "rgba(56, 38, 12, 0.72)");
      sg.addColorStop(0.35, "rgba(44, 30, 10, 0.36)");
      sg.addColorStop(1, "rgba(44, 30, 10, 0)");
      c.fillStyle = sg;
      c.fillRect(x1, y1 - 2, len, 13);
    } else if (side === "bottom") {
      const sg = c.createLinearGradient(0, y1 - 10, 0, y1 + 3);
      sg.addColorStop(0, "rgba(44, 30, 10, 0)");
      sg.addColorStop(0.65, "rgba(44, 30, 10, 0.32)");
      sg.addColorStop(1, "rgba(56, 38, 12, 0.65)");
      c.fillStyle = sg;
      c.fillRect(x1, y1 - 10, len, 13);
    } else if (side === "left") {
      const sg = c.createLinearGradient(x1 - 2, 0, x1 + 11, 0);
      sg.addColorStop(0, "rgba(56, 38, 12, 0.68)");
      sg.addColorStop(0.38, "rgba(44, 30, 10, 0.34)");
      sg.addColorStop(1, "rgba(44, 30, 10, 0)");
      c.fillStyle = sg;
      c.fillRect(x1 - 2, y1, 13, len);
    } else if (side === "right") {
      const sg = c.createLinearGradient(x1 - 11, 0, x1 + 2, 0);
      sg.addColorStop(0, "rgba(44, 30, 10, 0)");
      sg.addColorStop(0.62, "rgba(44, 30, 10, 0.34)");
      sg.addColorStop(1, "rgba(56, 38, 12, 0.68)");
      c.fillStyle = sg;
      c.fillRect(x1 - 11, y1, 13, len);
    }

    // 2. Organic irregular cluster of golden wheat stalks & fine leaning wheat ears (no repetitive beading!)
    const seed = side.charCodeAt(0) * 131 + x1 * 7 + y1 * 13;
    const hash = (n) => {
      const v = Math.sin(n * 12.9898 + seed * 0.13) * 43758.5453;
      return v - Math.floor(v);
    };

    const count = Math.ceil(len / 2.6);
    for (let i = 0; i < count; i++) {
      const r1 = hash(i * 3 + 1);
      const r2 = hash(i * 3 + 2);
      const r3 = hash(i * 3 + 3);
      const pos = (i + r1 * 0.85) * (len / count);
      const reach = 2.5 + r2 * 6.5;
      const sway = 1.8 + r3 * 3.2;

      const bx = isHoriz ? x1 + pos : x1;
      const by = isHoriz ? y1 : y1 + pos;

      let tx, ty;
      if (side === "top") {
        // Stems rooting slightly above edge & golden heads spilling down onto north shoulder
        tx = bx + sway;
        ty = by + reach;
      } else if (side === "bottom") {
        // Tall golden wheat stalks rising upward over the south shoulder edge!
        tx = bx + sway;
        ty = by - reach - 2.5;
      } else if (side === "left") {
        tx = bx + reach;
        ty = by - sway * 0.9;
      } else {
        tx = bx - reach;
        ty = by - sway * 0.9;
      }

      // Subtle dark stem shadow
      c.strokeStyle = "rgba(74, 48, 14, 0.55)";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(bx + 0.8, by + 0.8);
      c.lineTo(tx + 0.8, ty + 0.8);
      c.stroke();

      // Golden stalk + sunlit wheat ear tip
      c.strokeStyle = r3 > 0.62 ? "#f6d268" : r3 > 0.28 ? "#dfa834" : "#bd8520";
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(bx, by);
      c.lineTo(tx, ty);
      c.stroke();

      // Tiny sunlit tip highlight on outer stalks
      if (r2 > 0.45) {
        c.fillStyle = r3 > 0.5 ? "#ffe58a" : "#e9b842";
        c.fillRect(Math.round(tx) - 1, Math.round(ty) - 1, 2, 2);
      }
    }
    c.restore();
  }

  function rebuildGroundCache() {
    const W = COLS * TILE_SIZE;
    const H = ROWS * TILE_SIZE;
    gCtx.clearRect(0, 0, W, H);

    const pbX0 = PLAY_BOUNDS.minX * TILE_SIZE;
    const pbY0 = PLAY_BOUNDS.minY * TILE_SIZE;
    const pbX1 = (PLAY_BOUNDS.maxX + 1) * TILE_SIZE;
    const pbY1 = (PLAY_BOUNDS.maxY + 1) * TILE_SIZE;

    const rdX0 = ROAD_BOUNDS.minX * TILE_SIZE;
    const rdY0 = ROAD_BOUNDS.minY * TILE_SIZE;
    const rdX1 = (ROAD_BOUNDS.maxX + 1) * TILE_SIZE;
    const rdY1 = (ROAD_BOUNDS.maxY + 1) * TILE_SIZE;

    const exitRows = ROADS.exitRows || [];
    const exitCols = ROADS.exitCols || [];

    // 1. Dense Ukrainian golden wheat field surrounding the entire city
    fillTexturedRect(gCtx, images.tex_wheat, 0, 0, W, H, 0, 0.62);

    // 2. Rural roadside shoulder: perimeter ring + 1-tile shoulders flanking city exits
    fillTexturedRect(gCtx, images.tex_shoulder, pbX0, pbY0, pbX1 - pbX0, pbY1 - pbY0, 12, 0.72);
    for (const ey of exitRows) {
      const shEx0 = (ey - 1) * TILE_SIZE;
      const shEx1 = (ey + 3) * TILE_SIZE;
      fillTexturedRect(gCtx, images.tex_shoulder, 0, shEx0, pbX0 + 8, shEx1 - shEx0, 0, 0.72);
      fillTexturedRect(gCtx, images.tex_shoulder, pbX1 - 8, shEx0, W - (pbX1 - 8), shEx1 - shEx0, 0, 0.72);
    }
    for (const ex of exitCols) {
      const shCx0 = (ex - 1) * TILE_SIZE;
      const shCx1 = (ex + 3) * TILE_SIZE;
      fillTexturedRect(gCtx, images.tex_shoulder, shCx0, 0, shCx1 - shCx0, pbY0 + 8, 0, 0.72);
      fillTexturedRect(gCtx, images.tex_shoulder, shCx0, pbY1 - 8, shCx1 - shCx0, H - (pbY1 - 8), 0, 0.72);
    }

    // 3. Asphalt road network: city perimeter loop + horizontal (desktop) or vertical (mobile) exits
    fillTexturedRect(gCtx, images.tex_asphalt, rdX0, rdY0, rdX1 - rdX0, rdY1 - rdY0, 8, 0.75);
    for (const ey of exitRows) {
      const ex0 = ey * TILE_SIZE;
      const ex1 = (ey + 2) * TILE_SIZE;
      fillTexturedRect(gCtx, images.tex_asphalt, 0, ex0, rdX0 + 10, ex1 - ex0, 0, 0.75);
      fillTexturedRect(gCtx, images.tex_asphalt, rdX1 - 10, ex0, W - (rdX1 - 10), ex1 - ex0, 0, 0.75);
    }
    for (const ex of exitCols) {
      const cx0 = ex * TILE_SIZE;
      const cx1 = (ex + 2) * TILE_SIZE;
      fillTexturedRect(gCtx, images.tex_asphalt, cx0, 0, cx1 - cx0, rdY0 + 10, 0, 0.75);
      fillTexturedRect(gCtx, images.tex_asphalt, cx0, rdY1 - 10, cx1 - cx0, H - (rdY1 - 10), 0, 0.75);
    }

    // Weathered rural gravel-to-asphalt edge along perimeter road (open at exit mouths!)
    gCtx.save();
    if (exitRows.length > 0) {
      const ex0 = exitRows[0] * TILE_SIZE;
      const ex1 = (exitRows[0] + 2) * TILE_SIZE;
      gCtx.beginPath();
      gCtx.rect(0, 0, W, ex0);
      gCtx.rect(0, ex1, W, H - ex1);
      gCtx.rect(rdX0 + 12, ex0, rdX1 - rdX0 - 24, ex1 - ex0);
      gCtx.clip();
    } else if (exitCols.length > 0) {
      const cx0 = exitCols[0] * TILE_SIZE;
      const cx1 = (exitCols[0] + 2) * TILE_SIZE;
      gCtx.beginPath();
      gCtx.rect(0, 0, cx0, H);
      gCtx.rect(cx1, 0, W - cx1, H);
      gCtx.rect(cx0, rdY0 + 12, cx1 - cx0, rdY1 - rdY0 - 24);
      gCtx.clip();
    }
    gCtx.beginPath();
    gCtx.roundRect(rdX0, rdY0, rdX1 - rdX0, rdY1 - rdY0, 8);
    gCtx.strokeStyle = "rgba(182, 168, 134, 0.58)";
    gCtx.lineWidth = 3;
    gCtx.stroke();
    gCtx.beginPath();
    gCtx.roundRect(rdX0 + 1.5, rdY0 + 1.5, rdX1 - rdX0 - 3, rdY1 - rdY0 - 3, 7);
    gCtx.strokeStyle = "rgba(28, 32, 40, 0.45)";
    gCtx.lineWidth = 1.5;
    gCtx.stroke();
    gCtx.restore();

    // Matching weathered rural gravel edge along horizontal exits (left & right)
    if (exitRows.length > 0) {
      gCtx.save();
      for (const ey of exitRows) {
        const ex0 = ey * TILE_SIZE;
        const ex1 = (ey + 2) * TILE_SIZE;
        for (const [sx, sw] of [
          [0, rdX0],
          [rdX1, W - rdX1],
        ]) {
          for (const edgeY of [ex0, ex1]) {
            gCtx.strokeStyle = "rgba(182, 168, 134, 0.58)";
            gCtx.lineWidth = 3;
            gCtx.beginPath();
            gCtx.moveTo(sx, edgeY);
            gCtx.lineTo(sx + sw, edgeY);
            gCtx.stroke();

            const innerY = edgeY === ex0 ? ex0 + 1.5 : ex1 - 1.5;
            gCtx.strokeStyle = "rgba(28, 32, 40, 0.45)";
            gCtx.lineWidth = 1.5;
            gCtx.beginPath();
            gCtx.moveTo(sx, innerY);
            gCtx.lineTo(sx + sw, innerY);
            gCtx.stroke();
          }
        }
      }
      gCtx.restore();
    }

    // Matching weathered rural gravel edge along vertical exits (top & bottom)
    if (exitCols.length > 0) {
      gCtx.save();
      for (const ex of exitCols) {
        const cx0 = ex * TILE_SIZE;
        const cx1 = (ex + 2) * TILE_SIZE;
        for (const [sy, sh] of [
          [0, rdY0],
          [rdY1, H - rdY1],
        ]) {
          for (const edgeX of [cx0, cx1]) {
            gCtx.strokeStyle = "rgba(182, 168, 134, 0.58)";
            gCtx.lineWidth = 3;
            gCtx.beginPath();
            gCtx.moveTo(edgeX, sy);
            gCtx.lineTo(edgeX, sy + sh);
            gCtx.stroke();

            const innerX = edgeX === cx0 ? cx0 + 1.5 : cx1 - 1.5;
            gCtx.strokeStyle = "rgba(28, 32, 40, 0.45)";
            gCtx.lineWidth = 1.5;
            gCtx.beginPath();
            gCtx.moveTo(innerX, sy);
            gCtx.lineTo(innerX, sy + sh);
            gCtx.stroke();
          }
        }
      }
      gCtx.restore();
    }

    // 4. Road lane dashes inside the city + continuing cleanly along the exits
    const isIntersection = (tx, ty) => {
      const inH = ROADS.horizontal.some((hy) => ty >= hy - 0.6 && ty <= hy + 2.6);
      const inV = ROADS.vertical.some((vx) => tx >= vx - 0.6 && tx <= vx + 2.6);
      return inH && inV;
    };

    gCtx.fillStyle = "rgba(242, 240, 234, 0.68)";
    for (const hy of ROADS.horizontal) {
      const cy = (hy + 1) * TILE_SIZE - 1.5;
      const isExitRow = exitRows.includes(hy);
      const startPx = isExitRow ? 8 : rdX0 + 12;
      const endPx = isExitRow ? W - 8 : rdX1 - 24;
      for (let px = startPx; px < endPx; px += 38) {
        if (isIntersection(px / TILE_SIZE, hy + 1)) continue;
        gCtx.fillRect(px, cy, 18, 2.5);
      }
    }
    for (const vx of ROADS.vertical) {
      const cx = (vx + 1) * TILE_SIZE - 1.5;
      const isExitCol = exitCols.includes(vx);
      const startPy = isExitCol ? 8 : rdY0 + 12;
      const endPy = isExitCol ? H - 8 : rdY1 - 24;
      for (let py = startPy; py < endPy; py += 38) {
        if (isIntersection(vx + 1, py / TILE_SIZE)) continue;
        gCtx.fillRect(cx, py, 2.5, 18);
      }
    }

    // 5. Crisp zebra crosswalks ONLY at the 2 interior 4-way crossroads (connecting all 6 building blocks)
    const interiorV = ROADS.vertical.slice(1, -1);
    const interiorH = ROADS.horizontal.slice(1, -1);
    for (const hy of interiorH) {
      for (const vx of interiorV) {
        for (const side of [-1, 2]) {
          const sx = (vx + side) * TILE_SIZE + 5;
          for (let sy = hy * TILE_SIZE + 7; sy < (hy + 2) * TILE_SIZE - 7; sy += 10) {
            gCtx.fillStyle = "rgba(242, 240, 236, 0.76)";
            gCtx.fillRect(sx, sy, TILE_SIZE - 10, 4.5);
          }
        }
        for (const side of [-1, 2]) {
          const sy = (hy + side) * TILE_SIZE + 5;
          for (let sx = vx * TILE_SIZE + 7; sx < (vx + 2) * TILE_SIZE - 7; sx += 10) {
            gCtx.fillStyle = "rgba(242, 240, 236, 0.76)";
            gCtx.fillRect(sx, sy, 4.5, TILE_SIZE - 10);
          }
        }
      }
    }

    // 6. 3D Dense Golden Wheat Field Wall Edges & Cast Shadows bordering the Rural Shoulder + Exit Shoulders
    if (exitRows.length > 0) {
      const shEx0 = (exitRows[0] - 1) * TILE_SIZE;
      const shEx1 = (exitRows[0] + 3) * TILE_SIZE;

      // North & South continuous wheat wall edges
      drawWheatEdgeFringe(gCtx, pbX0, pbY0, pbX1, pbY0, "top");
      drawWheatEdgeFringe(gCtx, pbX0, pbY1, pbX1, pbY1, "bottom");

      // West & East wheat wall edges (split cleanly around the left & right asphalt exits)
      drawWheatEdgeFringe(gCtx, pbX0, pbY0, pbX0, shEx0, "left");
      drawWheatEdgeFringe(gCtx, pbX0, shEx1, pbX0, pbY1, "left");
      drawWheatEdgeFringe(gCtx, pbX1, pbY0, pbX1, shEx0, "right");
      drawWheatEdgeFringe(gCtx, pbX1, shEx1, pbX1, pbY1, "right");

      // Wheat wall edges framing the outer rural shoulders of the left & right exits
      drawWheatEdgeFringe(gCtx, 0, shEx0, pbX0, shEx0, "top");
      drawWheatEdgeFringe(gCtx, 0, shEx1, pbX0, shEx1, "bottom");
      drawWheatEdgeFringe(gCtx, pbX1, shEx0, W, shEx0, "top");
      drawWheatEdgeFringe(gCtx, pbX1, shEx1, W, shEx1, "bottom");
    } else if (exitCols.length > 0) {
      const shCx0 = (exitCols[0] - 1) * TILE_SIZE;
      const shCx1 = (exitCols[0] + 3) * TILE_SIZE;

      // West & East continuous wheat wall edges
      drawWheatEdgeFringe(gCtx, pbX0, pbY0, pbX0, pbY1, "left");
      drawWheatEdgeFringe(gCtx, pbX1, pbY0, pbX1, pbY1, "right");

      // North & South wheat wall edges (split cleanly around the top & bottom asphalt exits)
      drawWheatEdgeFringe(gCtx, pbX0, pbY0, shCx0, pbY0, "top");
      drawWheatEdgeFringe(gCtx, shCx1, pbY0, pbX1, pbY0, "top");
      drawWheatEdgeFringe(gCtx, pbX0, pbY1, shCx0, pbY1, "bottom");
      drawWheatEdgeFringe(gCtx, shCx1, pbY1, pbX1, pbY1, "bottom");

      // Wheat wall edges framing the outer rural shoulders of the top & bottom exits
      drawWheatEdgeFringe(gCtx, shCx0, 0, shCx0, pbY0, "left");
      drawWheatEdgeFringe(gCtx, shCx1, 0, shCx1, pbY0, "right");
      drawWheatEdgeFringe(gCtx, shCx0, pbY1, shCx0, H, "left");
      drawWheatEdgeFringe(gCtx, shCx1, pbY1, shCx1, H, "right");
    }

    // 7. Active ABIBABU Cobblestone City Blocks + Walkable Central Park Lawn
    for (const blk of BLOCKS) drawSidewalkBlock(gCtx, blk, false);

    for (const pk of PARKS) {
      const lx = (pk.x + 0.72) * TILE_SIZE;
      const ly = (pk.y + 0.72) * TILE_SIZE;
      const lw = (pk.w - 1.44) * TILE_SIZE;
      const lh = (pk.h - 1.44) * TILE_SIZE;
      fillTexturedRect(gCtx, images.tex_lawn, lx, ly, lw, lh, 8, 0.55);

      // Warm paved cross-walkway through the middle of the green park
      fillTexturedRect(
        gCtx,
        images.tex_warm,
        (pk.x + 2.85) * TILE_SIZE,
        ly + 2,
        1.3 * TILE_SIZE,
        lh - 4,
        3,
        0.7
      );
      fillTexturedRect(
        gCtx,
        images.tex_warm,
        lx + 2,
        (pk.y + 2.35) * TILE_SIZE,
        lw - 4,
        1.3 * TILE_SIZE,
        3,
        0.7
      );

      gCtx.save();
      gCtx.beginPath();
      gCtx.roundRect(lx, ly, lw, lh, 8);
      gCtx.strokeStyle = "rgba(245, 242, 232, 0.75)";
      gCtx.lineWidth = 2;
      gCtx.stroke();
      gCtx.restore();
    }

    state.groundDirty = false;
  }

  /* ------------------------------------------------------------------------
     Retro 8-Bit WebAudio Synthesizer (Muted by default)
     ------------------------------------------------------------------------ */

  let audioCtx = null;

  function playBeep(freq, duration, type = "square", gainVal = 0.035) {
    if (!state.soundEnabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  const sfxStep = () => playBeep(185 + (player.stepCount % 2) * 32, 0.04, "triangle", 0.022);
  const sfxDoor = () => {
    playBeep(440, 0.075, "square", 0.035);
    window.setTimeout(() => playBeep(660, 0.11, "square", 0.035), 75);
  };
  const sfxTalk = () => playBeep(540, 0.055, "square", 0.03);

  /* ------------------------------------------------------------------------
     i18n Helpers
     ------------------------------------------------------------------------ */

  function t(path, lang = state.lang) {
    const dict = I18N[lang] || I18N.uk;
    return path.split(".").reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : ""), dict);
  }

  function announce(text) {
    const el = document.getElementById("live-announcer");
    if (!el || !text) return;
    el.textContent = "";
    window.setTimeout(() => {
      el.textContent = text;
    }, 35);
  }

  function detectInitialLang() {
    const params = new URLSearchParams(window.location.search);
    const paramLang = params.get("lang");
    if (paramLang === "uk" || paramLang === "en") return paramLang;
    try {
      const saved = window.localStorage.getItem("abibabu-world-lang");
      if (saved === "uk" || saved === "en") return saved;
    } catch (_) {}
    return "uk";
  }

  function applyLanguage(lang, shouldAnnounce = false) {
    if (!I18N[lang]) return;
    state.lang = lang;
    document.documentElement.lang = lang;
    document.title = t("meta.title");
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute("content", t("meta.description"));

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const val = t(el.getAttribute("data-i18n"));
      if (val) el.textContent = val;
    });
    document.querySelectorAll("[data-i18n-aria-label]").forEach((el) => {
      const val = t(el.getAttribute("data-i18n-aria-label"));
      if (val) el.setAttribute("aria-label", val);
    });
    document.querySelectorAll("[data-lang-toggle]").forEach((btn) => {
      const code = btn.querySelector(".lang-toggle__code");
      const label = lang.toUpperCase();
      if (code) {
        code.textContent = label;
        code.setAttribute("lang", lang);
      } else {
        btn.textContent = label;
      }
      btn.setAttribute("data-current-lang", lang);
    });

    const moveSelect = document.getElementById("move-to-select");
    if (moveSelect) {
      const idx = moveSelect.selectedIndex;
      moveSelect.selectedIndex = -1;
      moveSelect.selectedIndex = idx;
    }

    try {
      window.localStorage.setItem("abibabu-world-lang", lang);
      const url = new URL(window.location.href);
      url.searchParams.set("lang", lang);
      window.history.replaceState({}, "", url.toString());
    } catch (_) {}

    updateZoneLabel();
    const bModal = document.getElementById("building-modal");
    if (bModal?.open && state.activeBuildingId) populateBuildingModal(state.activeBuildingId, true);
    const lbModal = document.getElementById("screen-lightbox");
    if (lbModal?.open) renderScreenLightbox();
    if (state.activeDialogue) renderDialogueBox(true);
    if (shouldAnnounce) announce(t("a11y.langSwitched"));
  }

  /* ------------------------------------------------------------------------
     Building Geometry, Collision & Pathfinding
     ------------------------------------------------------------------------ */

  function getBuildingVisualRect(b) {
    const im = images[`b_${b.id}`];
    const drawW = (b.visualWidthTiles || b.w) * TILE_SIZE;
    const aspect = im && im.complete && im.naturalWidth > 0 ? im.naturalHeight / im.naturalWidth : 0.72;
    const drawH = drawW * aspect;
    const centerX = (b.x + b.w / 2) * TILE_SIZE;
    const bottomY = (b.y + b.h) * TILE_SIZE + 3;
    return { x: centerX - drawW / 2, y: bottomY - drawH, w: drawW, h: drawH, bottomY };
  }

  function isDoorTile(tx, ty) {
    for (const b of BUILDINGS) {
      for (const d of b.doors) {
        if (d.x === tx && d.y === ty) return b;
      }
    }
    return null;
  }

  function getBuildingAtTile(tx, ty) {
    for (const b of BUILDINGS) {
      if (tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h) return b;
    }
    return null;
  }

  function getNpcAtTile(tx, ty, ignoreId = null) {
    for (const npc of npcs) {
      if (npc.id === ignoreId) continue;
      if ((npc.tx === tx && npc.ty === ty) || (npc.moving && npc.toX === tx && npc.toY === ty)) return npc;
    }
    return null;
  }

  function isWalkableForPlayer(tx, ty, ignoreNpcs = false) {
    if (tx < PLAY_BOUNDS.minX || tx > PLAY_BOUNDS.maxX || ty < PLAY_BOUNDS.minY || ty > PLAY_BOUNDS.maxY) return false;
    if (solid[ty][tx]) return false;
    if (!ignoreNpcs && getNpcAtTile(tx, ty)) return false;
    return true;
  }

  function isWalkableForNpc(npc, tx, ty) {
    if (tx < npc.bounds.minX || tx > npc.bounds.maxX || ty < npc.bounds.minY || ty > npc.bounds.maxY) return false;
    if (solid[ty][tx]) return false;
    if (isDoorTile(tx, ty)) return false;
    if ((player.tx === tx && player.ty === ty) || (player.moving && player.toX === tx && player.toY === ty)) return false;
    if (getNpcAtTile(tx, ty, npc.id)) return false;
    return true;
  }

  function computePath(startX, startY, goalX, goalY, ignoreNpcs = false) {
    if (startX === goalX && startY === goalY) return [];
    if (!isWalkableForPlayer(goalX, goalY, ignoreNpcs)) return [];

    const queue = [{ x: startX, y: startY }];
    const cameFrom = new Map();
    const key = (x, y) => `${x},${y}`;
    cameFrom.set(key(startX, startY), null);

    const dirs = [
      { dx: 0, dy: -1, dir: "up" },
      { dx: 0, dy: 1, dir: "down" },
      { dx: -1, dy: 0, dir: "left" },
      { dx: 1, dy: 0, dir: "right" },
    ];

    let found = false;
    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur.x === goalX && cur.y === goalY) {
        found = true;
        break;
      }
      for (const d of dirs) {
        const nx = cur.x + d.dx;
        const ny = cur.y + d.dy;
        const k = key(nx, ny);
        if (cameFrom.has(k)) continue;
        if (!isWalkableForPlayer(nx, ny, ignoreNpcs)) continue;
        if (isDoorTile(nx, ny) && (nx !== goalX || ny !== goalY)) continue;
        cameFrom.set(k, { x: cur.x, y: cur.y, dir: d.dir });
        queue.push({ x: nx, y: ny });
      }
    }

    if (!found) return [];
    const steps = [];
    let cx = goalX;
    let cy = goalY;
    while (cx !== startX || cy !== startY) {
      const prev = cameFrom.get(key(cx, cy));
      if (!prev) break;
      steps.push(prev.dir);
      cx = prev.x;
      cy = prev.y;
    }
    steps.reverse();
    return steps;
  }

  /* ------------------------------------------------------------------------
     Modal Dialogs (<dialog closedby="any">) + Fallbacks
     ------------------------------------------------------------------------ */

  let supportsDisplayTransitionCache;
  function canTransitionDisplay() {
    if (supportsDisplayTransitionCache !== undefined) return supportsDisplayTransitionCache;
    if (!window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) return false;
    const probe = document.createElement("div");
    probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
    document.body.appendChild(probe);
    window.getComputedStyle(probe).display;
    probe.style.display = "none";
    supportsDisplayTransitionCache = window.getComputedStyle(probe).display === "block";
    probe.remove();
    return supportsDisplayTransitionCache;
  }

  function supportsTopLayerExit() {
    return Boolean(window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay());
  }

  async function closeModalSmooth(dialog) {
    if (!dialog || !dialog.open) return;
    if (!supportsTopLayerExit()) {
      dialog.setAttribute("data-closing", "");
      const anims = dialog.getAnimations({ subtree: true });
      if (anims.length > 0) {
        await Promise.race([
          Promise.allSettled(anims.map((a) => a.finished)),
          new Promise((r) => window.setTimeout(r, 300)),
        ]);
      }
      if (!dialog.hasAttribute("data-closing")) return;
      dialog.removeAttribute("data-closing");
    }
    dialog.close();
  }

  function attachDialogFallbacks(dialog) {
    if (!dialog) return;
    dialog.addEventListener("cancel", (e) => {
      if (!supportsTopLayerExit()) {
        e.preventDefault();
        closeModalSmooth(dialog);
      }
    });
    dialog.addEventListener("close", () => {
      dialog.returnValue = "";
      const bModal = document.getElementById("building-modal");
      if (dialog.id === "screen-lightbox" && bModal?.open) {
        bModal.focus({ preventScroll: true });
      } else {
        canvas.focus({ preventScroll: true });
      }
    });

    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let downOut = false;
      dialog.addEventListener("pointerdown", (e) => {
        downOut = outside(e);
      });
      dialog.addEventListener("pointerup", (e) => {
        if (downOut && outside(e)) closeModalSmooth(dialog);
      });
    }
  }

  function isOverlayOpen() {
    const bModal = document.getElementById("building-modal");
    const hModal = document.getElementById("help-modal");
    const rModal = document.getElementById("region-modal");
    const lbModal = document.getElementById("screen-lightbox");
    const wModal = document.getElementById("welcome-modal");
    return Boolean(bModal?.open || hModal?.open || rModal?.open || lbModal?.open || wModal?.open || state.activeDialogue);
  }

  function escapeHtml(str) {
    return String(str).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  }

  function syncUrlHash(nextHash) {
    try {
      const url = new URL(window.location.href);
      url.hash = nextHash ? `#${nextHash}` : "";
      window.history.replaceState({}, "", url.toString());
    } catch (_) {}
  }

  function getCurrentCaseHash() {
    if (!state.activeBuildingId) return "";
    const data = t(`buildings.${state.activeBuildingId}`);
    const proj = data?.projects?.[state.activeProjectIndex];
    return proj?.id ? `${state.activeBuildingId}/${proj.id}` : state.activeBuildingId;
  }

  const preloadedScreens = new Set();
  function preloadBuildingScreens(data) {
    for (const p of data?.projects || []) {
      for (const s of p?.screens || []) {
        if (s.src && !preloadedScreens.has(s.src)) {
          preloadedScreens.add(s.src);
          const img = new Image();
          img.src = s.src;
        }
      }
    }
  }

  function getActiveProjectScreens() {
    if (!state.activeBuildingId) return [];
    const data = t(`buildings.${state.activeBuildingId}`);
    const proj = data?.projects?.[state.activeProjectIndex];
    return proj?.screens || [];
  }

  function renderScreenLightbox(animate = false) {
    const lbModal = document.getElementById("screen-lightbox");
    const screens = getActiveProjectScreens();
    if (!lbModal || !screens.length) return;

    const sIdx = Math.max(0, Math.min(screens.length - 1, state.activeScreenIndex));
    state.activeScreenIndex = sIdx;
    const cur = screens[sIdx];

    const bMeta = BUILDINGS.find((b) => b.id === state.activeBuildingId);
    if (bMeta) {
      lbModal.style.setProperty("--b-accent", bMeta.color);
    }
    const badgeEl = document.getElementById("lightbox-badge");
    if (badgeEl) {
      badgeEl.textContent = `${sIdx + 1} / ${screens.length}`;
      if (bMeta) badgeEl.style.backgroundColor = bMeta.color;
    }

    const titleEl = document.getElementById("lightbox-title");
    if (titleEl) titleEl.textContent = cur.label || "";

    const prevBtn = document.getElementById("lightbox-prev");
    const nextBtn = document.getElementById("lightbox-next");
    const hasMulti = screens.length > 1;
    if (prevBtn) prevBtn.hidden = !hasMulti;
    if (nextBtn) nextBtn.hidden = !hasMulti;

    const tabsEl = document.getElementById("lightbox-tabs");
    if (tabsEl) {
      tabsEl.innerHTML = screens
        .map(
          (s, i) => `
          <button
            type="button"
            class="shot-pill"
            aria-selected="${i === sIdx}"
            data-lb-screen-idx="${i}"
          >${escapeHtml(s.label)}</button>`
        )
        .join("");
    }

    const thumbsEl = document.getElementById("lightbox-thumbs");
    if (thumbsEl) {
      thumbsEl.innerHTML = hasMulti
        ? screens
            .map(
              (s, i) => `
            <button
              type="button"
              class="lightbox-thumb"
              aria-selected="${i === sIdx}"
              aria-label="${escapeHtml(s.label)}"
              data-lb-screen-idx="${i}"
            >
              <img src="${escapeHtml(s.src)}" alt="">
            </button>`
            )
            .join("")
        : "";
    }

    const imgEl = document.getElementById("lightbox-img");
    if (imgEl) {
      imgEl.src = cur.src;
      imgEl.alt = cur.label || "";
      if (animate) {
        imgEl.classList.remove("is-switching");
        void imgEl.offsetWidth;
        imgEl.classList.add("is-switching");
      }
    }

    const capEl = document.getElementById("lightbox-caption");
    if (capEl) capEl.textContent = cur.caption || "";
  }

  function stepLightboxScreen(delta) {
    const screens = getActiveProjectScreens();
    if (screens.length < 2) return;
    state.activeScreenIndex = (state.activeScreenIndex + delta + screens.length) % screens.length;
    sfxTalk();
    renderScreenLightbox(true);
    if (state.activeBuildingId) {
      const data = t(`buildings.${state.activeBuildingId}`);
      if (data?.projects) renderActiveCaseStudy(data, false);
    }
  }

  function openScreenLightbox(screenIdx = 0) {
    const screens = getActiveProjectScreens();
    if (!screens.length) return;
    state.activeScreenIndex = screenIdx;
    renderScreenLightbox();
    const lbModal = document.getElementById("screen-lightbox");
    if (lbModal && !lbModal.open) {
      lbModal.removeAttribute("data-closing");
      lbModal.showModal();
    }
  }

  function renderActiveCaseStudy(data, animate = false) {
    const projects = data.projects || [];
    const tabsEl = document.getElementById("modal-case-tabs");
    const detailEl = document.getElementById("modal-case-detail");
    if (!tabsEl || !detailEl || !projects.length) return;

    const idx = Math.max(0, Math.min(projects.length - 1, state.activeProjectIndex));
    state.activeProjectIndex = idx;
    const proj = projects[idx];

    tabsEl.innerHTML = projects
      .map((p, i) => {
        const selected = i === idx;
        const tabId = `case-tab-${escapeHtml(p.id || i)}`;
        return `
          <button
            type="button"
            id="${tabId}"
            class="case-top-tab"
            role="tab"
            aria-selected="${selected}"
            aria-controls="modal-case-detail"
            tabindex="${selected ? "0" : "-1"}"
            data-case-idx="${i}"
          >
            <span class="case-top-tab__kicker">${escapeHtml(p.kicker || `0${i + 1}`)}</span>
            <span class="case-top-tab__label">${escapeHtml(p.tabTitle || p.title)}</span>
          </button>`;
      })
      .join("");

    detailEl.setAttribute("aria-labelledby", `case-tab-${escapeHtml(proj.id || idx)}`);

    const screens = proj.screens || [];
    let sliderHtml = "";
    if (screens.length > 0) {
      const sIdx = Math.max(0, Math.min(screens.length - 1, state.activeScreenIndex));
      state.activeScreenIndex = sIdx;
      const cur = screens[sIdx];

      const navArrows =
        screens.length > 1
          ? `
            <button type="button" class="shot-nav-btn shot-nav-btn--prev" data-action="prev-screen" aria-label="Previous screenshot">‹</button>
            <button type="button" class="shot-nav-btn shot-nav-btn--next" data-action="next-screen" aria-label="Next screenshot">›</button>`
          : "";

      const pillsHtml = screens
        .map(
          (s, i) => `
          <button
            type="button"
            class="shot-pill"
            aria-selected="${i === sIdx}"
            data-screen-idx="${i}"
          >${escapeHtml(s.label)}</button>`
        )
        .join("");

      sliderHtml = `
        <div class="shot-slider">
          <div class="shot-window">
            <div class="shot-window__bar">
              <span class="shot-window__dots" aria-hidden="true"><i></i><i></i><i></i></span>
              <span class="shot-window__title">${escapeHtml(cur.url || cur.label)}</span>
              <button type="button" class="shot-window__zoom" data-action="zoom-screen">
                ${escapeHtml(t("modal.zoomBtn"))}
              </button>
            </div>
            <div class="shot-stage">
              <img
                src="${escapeHtml(cur.src)}"
                alt="${escapeHtml(cur.label)}"
                class="shot-stage__img"
                data-action="zoom-screen"
              >
              ${navArrows}
            </div>
          </div>
          <div class="shot-controls">
            <div class="shot-pills" role="tablist">${pillsHtml}</div>
          </div>
          <p class="shot-caption">${escapeHtml(cur.caption || "")}</p>
        </div>`;
    }

    const kpisHtml = (proj.metrics || []).length
      ? `
        <dl class="concise-kpis">
          ${proj.metrics
            .map((m) => `<div class="concise-kpi"><dt>${escapeHtml(m.label)}</dt><dd>${escapeHtml(m.value)}</dd></div>`)
            .join("")}
        </dl>`
      : "";

    const featuresHtml = (proj.features || []).length
      ? `
        <section class="concise-stack">
          <h3 class="rpg-modal__heading">${escapeHtml(t("modal.featuresHeading"))}</h3>
          <div class="concise-features">
            ${proj.features
              .map(
                (f) => `
              <div class="concise-feature">
                <h4 class="concise-feature__title">
                  <span aria-hidden="true">${escapeHtml(f.icon || "▸")}</span>
                  <span>${escapeHtml(f.title)}</span>
                </h4>
                <p class="concise-feature__text">${escapeHtml(f.text)}</p>
              </div>`
              )
              .join("")}
          </div>
        </section>`
      : "";

    const integrationsHtml = (proj.integrations || []).length
      ? `
        <section class="concise-stack">
          <h3 class="rpg-modal__heading">${escapeHtml(t("modal.integrationsHeading"))}</h3>
          <ul class="concise-stack__chips" role="list">
            ${proj.integrations
              .map((it) => {
                const name = typeof it === "string" ? it : it.name;
                const isKey = typeof it === "object" && it.key;
                return `<li class="integration-chip${isKey ? " integration-chip--key" : ""}">${escapeHtml(name)}</li>`;
              })
              .join("")}
          </ul>
        </section>`
      : "";

    detailEl.innerHTML = `
      ${sliderHtml}
      <div class="case-concise__info">
        <div class="concise-intro">
          <div class="concise-intro__head">
            <h2 class="concise-intro__title">${escapeHtml(proj.title)}</h2>
          </div>
          <p class="concise-intro__text">${escapeHtml(proj.summary || "")}</p>
          ${kpisHtml}
        </div>
        ${featuresHtml}
        ${integrationsHtml}
      </div>
    `;

    syncUrlHash(getCurrentCaseHash());

    if (animate) {
      detailEl.classList.remove("is-switching");
      void detailEl.offsetWidth;
      detailEl.classList.add("is-switching");
    }
  }

  function openContactInquiryFromModal() {
    const currentBuildingId = state.activeBuildingId;
    const data = currentBuildingId ? t(`buildings.${currentBuildingId}`) : null;
    const activeProj = data?.projects?.[state.activeProjectIndex] || null;
    const caseName = activeProj ? activeProj.tabTitle || activeProj.title : data?.title || "";
    const buildingName = data?.nav || data?.short || "ABIBABU";

    populateBuildingModal("contact", false);
    const modal = document.getElementById("building-modal");
    if (modal && !modal.open) {
      modal.removeAttribute("data-closing");
      modal.showModal();
    }

    const msgInput = document.getElementById("c-message");
    const nameInput = document.getElementById("c-name");
    if (msgInput && caseName && currentBuildingId !== "contact") {
      const currentVal = msgInput.value.trim();
      if (!currentVal || currentVal === state.lastAutoDraft) {
        const template = t("modal.inquiryDraft") || "";
        const draft = template.replace("{case}", caseName).replace("{building}", buildingName);
        msgInput.value = draft;
        state.lastAutoDraft = draft;
      }
    }

    const formEl = document.getElementById("contact-form");
    if (formEl) {
      formEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } else if (modal) {
      modal.scrollTop = 0;
    }
    window.setTimeout(() => {
      (nameInput && !nameInput.value.trim() ? nameInput : msgInput)?.focus();
    }, 60);
  }

  function populateBuildingModal(buildingId, preserveTab = false) {
    const data = t(`buildings.${buildingId}`);
    const buildingMeta = BUILDINGS.find((b) => b.id === buildingId);
    if (!data || !buildingMeta) return;

    if (!preserveTab || state.activeBuildingId !== buildingId) {
      state.activeProjectIndex = 0;
      state.activeScreenIndex = 0;
    }
    state.activeBuildingId = buildingId;
    preloadBuildingScreens(data);

    const modalEl = document.getElementById("building-modal");
    if (modalEl) {
      modalEl.style.setProperty("--b-accent", buildingMeta.color);
    }

    const tagEl = document.getElementById("modal-tag");
    tagEl.textContent = data.tag;
    tagEl.style.backgroundColor = buildingMeta.color;
    tagEl.style.color = "#ffffff";
    document.getElementById("modal-sector").textContent = data.sector;

    const footerCta = document.getElementById("modal-footer-cta");
    if (footerCta) footerCta.hidden = Boolean(data.isContact);

    document.getElementById("modal-emblem").innerHTML = `<img src="${escapeHtml(buildingMeta.sprite)}" alt="${escapeHtml(data.title)}" class="rpg-modal__sprite">`;
    document.getElementById("modal-title").textContent = data.title;
    document.getElementById("modal-subtitle").textContent = data.subtitle;

    const descEl = document.getElementById("modal-description");
    const hasMultiProjects = Array.isArray(data.projects) && data.projects.length > 0;
    if (descEl) {
      descEl.textContent = data.description || "";
      descEl.hidden = hasMultiProjects || !data.description;
    }

    const showcaseWrap = document.getElementById("modal-projects-showcase");
    const highlightsEl = document.getElementById("modal-highlights");
    const stackWrap = document.getElementById("modal-stack-wrap");
    const metricsWrap = document.getElementById("modal-metrics-wrap");
    const contactWrap = document.getElementById("modal-contact-wrap");

    if (data.isContact) {
      if (showcaseWrap) showcaseWrap.hidden = true;
      highlightsEl.innerHTML = "";
      highlightsEl.hidden = true;
      stackWrap.hidden = true;
      metricsWrap.hidden = true;
      contactWrap.hidden = false;
      syncUrlHash("contact");
    } else if (hasMultiProjects) {
      if (showcaseWrap) showcaseWrap.hidden = false;
      highlightsEl.innerHTML = "";
      highlightsEl.hidden = true;
      stackWrap.hidden = true;
      metricsWrap.hidden = true;
      contactWrap.hidden = true;
      renderActiveCaseStudy(data, false);
    } else {
      if (showcaseWrap) showcaseWrap.hidden = true;
      highlightsEl.hidden = false;
      stackWrap.hidden = false;
      metricsWrap.hidden = false;
      contactWrap.hidden = true;

      highlightsEl.innerHTML = (data.highlights || [])
        .map(
          (item) => `
          <div class="highlight-card">
            <h3 class="highlight-card__title">${escapeHtml(item.title)}</h3>
            <p class="highlight-card__text">${escapeHtml(item.text)}</p>
          </div>`
        )
        .join("");

      document.getElementById("modal-stack").innerHTML = (data.stack || [])
        .map((chip) => `<li class="stack-chip">${escapeHtml(chip)}</li>`)
        .join("");

      document.getElementById("modal-metrics").innerHTML = (data.metrics || [])
        .map((m) => `<div class="metric-box"><dt>${escapeHtml(m.label)}</dt><dd>${escapeHtml(m.value)}</dd></div>`)
        .join("");
      syncUrlHash(buildingId);
    }
  }

  function syncMoveSelect(buildingId) {
    const moveSelect = document.getElementById("move-to-select");
    if (!moveSelect) return;
    if (!buildingId) {
      moveSelect.selectedIndex = 0;
    } else {
      moveSelect.value = buildingId;
    }
  }

  function cancelAutoWalk() {
    if (state.autoWalkBuildingId) {
      state.autoWalkBuildingId = null;
      state.autoWalkRetryTimer = 0;
      syncMoveSelect("");
    }
  }

  function planPathToBuilding(buildingId) {
    const b = BUILDINGS.find((item) => item.id === buildingId);
    if (!b || !b.doors || !b.doors.length) return false;
    const door = b.doors[0];
    const startX = player.moving ? player.toX : player.tx;
    const startY = player.moving ? player.toY : player.ty;

    if (startX === door.x && startY === door.y) {
      player.path = [];
      return true;
    }

    let path = computePath(startX, startY, door.x, door.y, false);
    if (path.length === 0) {
      path = computePath(startX, startY, door.x, door.y, true);
    }
    player.path = path;
    state.clickTarget = { x: b.front.x, y: b.front.y };
    return path.length > 0;
  }

  function walkToAndEnterBuilding(buildingId) {
    const b = BUILDINGS.find((item) => item.id === buildingId);
    if (!b) return;

    closeDialogue();
    for (const id of ["building-modal", "help-modal", "region-modal", "screen-lightbox", "welcome-modal"]) {
      const dlg = document.getElementById(id);
      if (dlg?.open) dlg.close();
    }

    keysHeld.clear();
    state.cameraFree = false;
    state.camVelX = 0;
    state.camVelY = 0;
    state.doorCooldown = 0;
    state.autoWalkBuildingId = buildingId;
    state.autoWalkRetryTimer = 0;
    syncMoveSelect(buildingId);

    planPathToBuilding(buildingId);
    canvas.focus({ preventScroll: true });
  }

  function openBuildingModal(buildingId, projectIndex = 0) {
    closeDialogue();
    cancelAutoWalk();
    keysHeld.clear();
    state.camVelX = 0;
    state.camVelY = 0;
    player.path = [];
    state.clickTarget = null;
    sfxDoor();

    const wModal = document.getElementById("welcome-modal");
    if (wModal?.open) wModal.close();

    state.activeBuildingId = buildingId;
    state.activeProjectIndex = projectIndex;
    state.activeScreenIndex = 0;
    populateBuildingModal(buildingId, true);
    const modal = document.getElementById("building-modal");
    if (modal && !modal.open) {
      modal.removeAttribute("data-closing");
      modal.showModal();
    }
    if (modal) modal.scrollTop = 0;
  }

  function applyUrlHashRoute(fromHashChange = false) {
    const raw = (window.location.hash || "").replace(/^#\/?/, "").trim();
    if (!raw) {
      if (fromHashChange) {
        for (const id of ["screen-lightbox", "building-modal"]) {
          const dlg = document.getElementById(id);
          if (dlg?.open) closeModalSmooth(dlg);
        }
      }
      return;
    }
    const [buildingId, caseId] = raw.split("/");
    const b = BUILDINGS.find((item) => item.id === buildingId);
    if (!b) return;

    teleportPlayerToBuildingFront(buildingId);
    snapCameraToPlayer();

    let projIdx = 0;
    if (caseId) {
      const data = t(`buildings.${buildingId}`);
      const found = (data?.projects || []).findIndex((p) => p.id === caseId);
      if (found >= 0) projIdx = found;
    }
    openBuildingModal(buildingId, projIdx);
  }

  function teleportPlayerToBuildingFront(buildingId) {
    const b = BUILDINGS.find((item) => item.id === buildingId);
    if (!b) return;
    cancelAutoWalk();
    state.cameraFree = false;
    state.camVelX = 0;
    state.camVelY = 0;
    player.tx = b.front.x;
    player.ty = b.front.y;
    player.fromX = b.front.x;
    player.fromY = b.front.y;
    player.toX = b.front.x;
    player.toY = b.front.y;
    player.px = b.front.x * TILE_SIZE;
    player.py = b.front.y * TILE_SIZE;
    player.moving = false;
    player.moveProgress = 0;
    player.dir = "up";
    player.path = [];
    state.clickTarget = null;
    updateZoneLabel();
  }

  /* ------------------------------------------------------------------------
     Pokémon-Style NPC Dialogue Controller
     ------------------------------------------------------------------------ */

  function drawNpcPortrait(npc) {
    const ts = images.tileset;
    if (!portraitCtx || !ts || !ts.complete) return;
    portraitCtx.imageSmoothingEnabled = false;
    portraitCtx.clearRect(0, 0, 48, 48);
    portraitCtx.drawImage(ts, CHAR_DIR_BASE_COL.down * TILE_SIZE, npc.charRow * TILE_SIZE, TILE_SIZE, TILE_SIZE, 0, 0, 48, 48);
  }

  function openNpcDialogue(npc) {
    cancelAutoWalk();
    keysHeld.clear();
    state.camVelX = 0;
    state.camVelY = 0;
    player.path = [];
    state.clickTarget = null;

    const dx = player.tx - npc.tx;
    const dy = player.ty - npc.ty;
    if (Math.abs(dx) + Math.abs(dy) <= 3) {
      if (Math.abs(dx) >= Math.abs(dy)) npc.dir = dx >= 0 ? "right" : "left";
      else npc.dir = dy >= 0 ? "down" : "up";
      player.dir = OPPOSITE_DIR[npc.dir];
    }

    sfxTalk();
    state.activeDialogue = { npc, lineIndex: 0, shownChars: 0, timer: 0 };
    renderDialogueBox(false);
  }

  function renderDialogueBox(instant = false) {
    const box = document.getElementById("dialogue-box");
    if (!box || !state.activeDialogue) return;

    const { npc, lineIndex } = state.activeDialogue;
    const npcData = t(`npcs.${npc.id}`);
    const lines = npcData.lines || [];
    const fullLine = lines[lineIndex] || "";

    if (instant || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      state.activeDialogue.shownChars = fullLine.length;
    }

    document.getElementById("dialogue-name").textContent = npcData.name;
    document.getElementById("dialogue-role").textContent = npcData.role;
    document.getElementById("dialogue-step").textContent = `${lineIndex + 1} / ${lines.length}`;
    document.getElementById("dialogue-text").textContent = fullLine.slice(0, state.activeDialogue.shownChars);

    const isLast = lineIndex >= lines.length - 1;
    document.getElementById("dialogue-next-label").textContent = t(isLast ? "dialogue.finish" : "dialogue.next");
    drawNpcPortrait(npc);
    box.hidden = false;
  }

  function advanceDialogue() {
    if (!state.activeDialogue) return;
    const { npc, lineIndex } = state.activeDialogue;
    const lines = t(`npcs.${npc.id}`).lines || [];
    const fullLine = lines[lineIndex] || "";

    if (state.activeDialogue.shownChars < fullLine.length) {
      state.activeDialogue.shownChars = fullLine.length;
      document.getElementById("dialogue-text").textContent = fullLine;
      return;
    }

    if (lineIndex < lines.length - 1) {
      state.activeDialogue.lineIndex += 1;
      state.activeDialogue.shownChars = 0;
      state.activeDialogue.timer = 0;
      sfxTalk();
      renderDialogueBox(false);
    } else {
      closeDialogue();
    }
  }

  function closeDialogue() {
    state.activeDialogue = null;
    const box = document.getElementById("dialogue-box");
    if (box) box.hidden = true;
    canvas.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------------
     Context Interaction & Zone Detection
     ------------------------------------------------------------------------ */

  function getNearbyInteraction() {
    const v = DIR_VEC[player.dir];
    const fx = player.tx + v.dx;
    const fy = player.ty + v.dy;

    const npcFront = getNpcAtTile(fx, fy);
    if (npcFront) return { type: "npc", target: npcFront };

    const doorFront = isDoorTile(fx, fy);
    if (doorFront) return { type: "building", target: doorFront };

    const buildingFront = getBuildingAtTile(fx, fy);
    if (buildingFront) return { type: "building", target: buildingFront };

    for (const d of Object.values(DIR_VEC)) {
      const adjNpc = getNpcAtTile(player.tx + d.dx, player.ty + d.dy);
      if (adjNpc) return { type: "npc", target: adjNpc };
    }
    return null;
  }

  function triggerInteract() {
    if (state.activeDialogue) {
      advanceDialogue();
      return;
    }
    const near = getNearbyInteraction();
    if (!near) return;
    if (near.type === "npc") openNpcDialogue(near.target);
    else if (near.type === "building") openBuildingModal(near.target.id);
  }

  function updateZoneLabel() {
    const el = document.getElementById("zone-indicator");
    if (!el) return;

    const { tx, ty } = player;
    const onHorizontalMain = (ROADS.exitRows || []).some((ey) => ty === ey || ty === ey + 1);
    const onVerticalMain = (ROADS.exitCols || []).some((ex) => tx === ex || tx === ex + 1);

    let zoneKey = "zones.square";
    if (!onHorizontalMain && !onVerticalMain) {
      let nearest = null;
      let bestDist = Infinity;
      for (const b of BUILDINGS) {
        const bx = b.x + b.w / 2;
        const by = b.y + b.h / 2;
        const dist = Math.hypot(tx + 0.5 - bx, ty + 0.5 - by);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = b;
        }
      }
      if (nearest) zoneKey = `zones.${nearest.id}`;
    }

    el.textContent = t(zoneKey);
  }

  /* ------------------------------------------------------------------------
     Player & NPC Simulation
     ------------------------------------------------------------------------ */

  function getKeyboardDir() {
    if (keysHeld.has("ArrowUp") || keysHeld.has("KeyW")) return "up";
    if (keysHeld.has("ArrowDown") || keysHeld.has("KeyS")) return "down";
    if (keysHeld.has("ArrowLeft") || keysHeld.has("KeyA")) return "left";
    if (keysHeld.has("ArrowRight") || keysHeld.has("KeyD")) return "right";
    return null;
  }

  function tryStartPlayerStep(dir) {
    player.dir = dir;
    const { dx, dy } = DIR_VEC[dir];
    const nx = player.tx + dx;
    const ny = player.ty + dy;

    if (!isWalkableForPlayer(nx, ny)) {
      player.path = [];
      state.clickTarget = null;
      return false;
    }

    player.fromX = player.tx;
    player.fromY = player.ty;
    player.toX = nx;
    player.toY = ny;
    player.moving = true;
    player.moveProgress = 0;
    player.stepCount += 1;
    sfxStep();
    return true;
  }

  function updatePlayer(dt) {
    if (state.doorCooldown > 0) state.doorCooldown = Math.max(0, state.doorCooldown - dt);
    if (isOverlayOpen()) {
      joystick.reset?.();
      return;
    }

    if (player.moving) {
      player.moveProgress += dt * player.speed;
      if (player.moveProgress >= 1) {
        player.tx = player.toX;
        player.ty = player.toY;
        player.px = player.tx * TILE_SIZE;
        player.py = player.ty * TILE_SIZE;
        player.moving = false;
        player.moveProgress = 0;
        updateZoneLabel();

        const doorBuilding = isDoorTile(player.tx, player.ty);
        if (doorBuilding && state.doorCooldown <= 0) {
          cancelAutoWalk();
          player.tx = doorBuilding.front.x;
          player.ty = doorBuilding.front.y;
          player.px = player.tx * TILE_SIZE;
          player.py = player.ty * TILE_SIZE;
          player.dir = "down";
          state.doorCooldown = 0.6;
          openBuildingModal(doorBuilding.id);
          return;
        }
      } else {
        const p = player.moveProgress;
        player.px = (player.fromX + (player.toX - player.fromX) * p) * TILE_SIZE;
        player.py = (player.fromY + (player.toY - player.fromY) * p) * TILE_SIZE;
        return;
      }
    }

    const kbDir = getKeyboardDir();
    if (kbDir) {
      state.cameraFree = false;
      state.camVelX = 0;
      state.camVelY = 0;
      cancelAutoWalk();
      player.path = [];
      state.clickTarget = null;
      tryStartPlayerStep(kbDir);
    } else if (joystick.primary) {
      state.cameraFree = false;
      state.camVelX = 0;
      state.camVelY = 0;
      cancelAutoWalk();
      player.path = [];
      state.clickTarget = null;
      const preferSecondary = joystick.isDiagonal && joystick.secondary && player.stepCount % 2 === 1;
      const firstDir = preferSecondary ? joystick.secondary : joystick.primary;
      const secondDir = preferSecondary ? joystick.primary : joystick.secondary;
      if (!tryStartPlayerStep(firstDir) && secondDir) {
        tryStartPlayerStep(secondDir);
      }
    } else if (player.path.length > 0) {
      const nextDir = player.path.shift();
      if (!tryStartPlayerStep(nextDir)) {
        if (state.autoWalkBuildingId) {
          const { dx, dy } = DIR_VEC[nextDir];
          const blockingNpc = getNpcAtTile(player.tx + dx, player.ty + dy);
          if (blockingNpc) blockingNpc.waitTimer = 0;

          const targetB = BUILDINGS.find((b) => b.id === state.autoWalkBuildingId);
          const door = targetB?.doors?.[0];
          const detour = door ? computePath(player.tx, player.ty, door.x, door.y, false) : [];
          if (detour.length > 0) {
            player.path = detour;
            const retryDir = player.path.shift();
            tryStartPlayerStep(retryDir);
          } else {
            player.path = [];
            state.autoWalkRetryTimer = 0.2;
          }
        } else if (state.clickTarget) {
          const { dx, dy } = DIR_VEC[nextDir];
          const blockingNpc = getNpcAtTile(player.tx + dx, player.ty + dy);
          if (blockingNpc) blockingNpc.waitTimer = 0;

          const detour = computePath(player.tx, player.ty, state.clickTarget.x, state.clickTarget.y, false);
          if (detour.length > 0) {
            player.path = detour;
            const retryDir = player.path.shift();
            if (!tryStartPlayerStep(retryDir)) {
              player.path = [];
              state.clickTarget = null;
            }
          } else {
            player.path = [];
            state.clickTarget = null;
          }
        } else {
          player.path = [];
          state.clickTarget = null;
        }
      } else if (player.path.length === 0 && !state.autoWalkBuildingId) {
        state.clickTarget = null;
      }
    } else if (state.autoWalkBuildingId) {
      state.autoWalkRetryTimer -= dt;
      if (state.autoWalkRetryTimer <= 0) {
        state.autoWalkRetryTimer = 0.2;
        const targetB = BUILDINGS.find((b) => b.id === state.autoWalkBuildingId);
        if (targetB) {
          const frontNpc = getNpcAtTile(targetB.front.x, targetB.front.y);
          if (frontNpc) frontNpc.waitTimer = 0;
          planPathToBuilding(state.autoWalkBuildingId);
        } else {
          cancelAutoWalk();
        }
      }
    }
  }

  function updateNpcs(dt) {
    const talkingNpcId = state.activeDialogue ? state.activeDialogue.npc.id : null;

    for (const npc of npcs) {
      if (npc.id === talkingNpcId) continue;

      if (npc.moving) {
        npc.moveProgress += dt * npc.speed;
        if (npc.moveProgress >= 1) {
          npc.tx = npc.toX;
          npc.ty = npc.toY;
          npc.px = npc.tx * TILE_SIZE;
          npc.py = npc.ty * TILE_SIZE;
          npc.moving = false;
          npc.moveProgress = 0;
          npc.waitTimer = 0.75 + Math.random() * 2.2;
        } else {
          const p = npc.moveProgress;
          npc.px = (npc.fromX + (npc.toX - npc.fromX) * p) * TILE_SIZE;
          npc.py = (npc.fromY + (npc.toY - npc.fromY) * p) * TILE_SIZE;
        }
      } else {
        npc.waitTimer -= dt;
        if (npc.waitTimer <= 0) {
          const dirs = ["up", "down", "left", "right"];
          for (let i = dirs.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
          }
          if (Math.random() < 0.45) dirs.unshift(npc.dir);

          let moved = false;
          for (const d of dirs) {
            const { dx, dy } = DIR_VEC[d];
            const nx = npc.tx + dx;
            const ny = npc.ty + dy;
            if (isWalkableForNpc(npc, nx, ny)) {
              npc.dir = d;
              npc.fromX = npc.tx;
              npc.fromY = npc.ty;
              npc.toX = nx;
              npc.toY = ny;
              npc.moving = true;
              npc.moveProgress = 0;
              npc.stepCount += 1;
              moved = true;
              break;
            }
          }
          if (!moved) npc.waitTimer = 1.0 + Math.random() * 1.4;
        }
      }
    }
  }

  function updateBuildingOpacity(dt) {
    const pLeft = player.px + 4;
    const pRight = player.px + TILE_SIZE - 4;
    const pTop = player.py - 4;
    const pFeet = player.py + TILE_SIZE;
    const blend = Math.min(1, dt * 12);
    const glowBlend = Math.min(1, dt * 14);

    for (const b of BUILDINGS) {
      const r = getBuildingVisualRect(b);
      // True when the player walks behind the building's roof/body silhouette
      const isBehind =
        pRight > r.x + 2 &&
        pLeft < r.x + r.w - 2 &&
        pFeet < r.bottomY - 4 &&
        pFeet > r.y - 2 &&
        pTop < r.bottomY - 8;

      const target = isBehind ? 0.34 : 1.0;
      buildingOpacity[b.id] += (target - buildingOpacity[b.id]) * blend;
      if (Math.abs(buildingOpacity[b.id] - target) < 0.005) {
        buildingOpacity[b.id] = target;
      }

      const targetGlow =
        (state.hoverBuilding && state.hoverBuilding.id === b.id) || state.autoWalkBuildingId === b.id ? 1.0 : 0.0;
      buildingSignGlow[b.id] += (targetGlow - buildingSignGlow[b.id]) * glowBlend;
      if (Math.abs(buildingSignGlow[b.id] - targetGlow) < 0.005) {
        buildingSignGlow[b.id] = targetGlow;
      }
    }
  }

  function updateDialogueTypewriter(dt) {
    if (!state.activeDialogue) return;
    const { npc, lineIndex } = state.activeDialogue;
    const fullLine = (t(`npcs.${npc.id}`).lines || [])[lineIndex] || "";
    if (state.activeDialogue.shownChars >= fullLine.length) return;

    state.activeDialogue.timer += dt;
    const cps = 54;
    const add = Math.floor(state.activeDialogue.timer * cps);
    if (add > 0) {
      state.activeDialogue.timer -= add / cps;
      state.activeDialogue.shownChars = Math.min(fullLine.length, state.activeDialogue.shownChars + add);
      document.getElementById("dialogue-text").textContent = fullLine.slice(0, state.activeDialogue.shownChars);
    }
  }

  /* ------------------------------------------------------------------------
     Crisp Geometric Entrance Logos (Rendered Inside Each Building's Entrance Sign!)
     ------------------------------------------------------------------------ */

  function drawEntranceIcon(c, icon, cx, cy, r, color) {
    c.save();
    c.translate(cx, cy);
    c.fillStyle = color;
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.lineCap = "round";
    c.lineJoin = "round";

    if (icon === "wrench") {
      // STO Wrench + Gear emblem
      c.beginPath();
      c.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(-r * 0.65, r * 0.65);
      c.lineTo(r * 0.55, -r * 0.55);
      c.lineWidth = 2.6;
      c.stroke();
      c.beginPath();
      c.arc(r * 0.58, -r * 0.58, r * 0.28, 0.4, Math.PI * 1.7);
      c.stroke();
    } else if (icon === "bolt") {
      // EMS Lightning Bolt
      c.beginPath();
      c.moveTo(r * 0.15, -r * 0.92);
      c.lineTo(-r * 0.58, r * 0.08);
      c.lineTo(-r * 0.05, r * 0.08);
      c.lineTo(-r * 0.2, r * 0.92);
      c.lineTo(r * 0.58, -r * 0.08);
      c.lineTo(r * 0.05, -r * 0.08);
      c.closePath();
      c.fill();
    } else if (icon === "chain") {
      // Blockchain Hexagonal Node
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const x = Math.cos(a) * r * 0.85;
        const y = Math.sin(a) * r * 0.85;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.closePath();
      c.stroke();
      c.beginPath();
      c.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      c.fill();
    } else if (icon === "mail") {
      // Postal Envelope
      const w = r * 1.65;
      const h = r * 1.15;
      c.strokeRect(-w / 2, -h / 2, w, h);
      c.beginPath();
      c.moveTo(-w / 2, -h / 2);
      c.lineTo(0, h * 0.12);
      c.lineTo(w / 2, -h / 2);
      c.stroke();
    } else if (icon === "chip") {
      // Hardware Microchip IC
      const s = r * 1.05;
      c.fillRect(-s / 2, -s / 2, s, s);
      for (const o of [-r * 0.32, r * 0.32]) {
        c.beginPath();
        c.moveTo(o, -s / 2);
        c.lineTo(o, -r * 0.9);
        c.moveTo(o, s / 2);
        c.lineTo(o, r * 0.9);
        c.moveTo(-s / 2, o);
        c.lineTo(-r * 0.9, o);
        c.moveTo(s / 2, o);
        c.lineTo(r * 0.9, o);
        c.stroke();
      }
    } else if (icon === "signal") {
      // Contacts Radio Signal Waves
      c.beginPath();
      c.arc(0, r * 0.25, r * 0.24, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(0, r * 0.25, r * 0.62, Math.PI * 1.15, Math.PI * 1.85);
      c.stroke();
      c.beginPath();
      c.arc(0, r * 0.25, r * 0.98, Math.PI * 1.2, Math.PI * 1.8);
      c.stroke();
    }

    c.restore();
  }

  /* ------------------------------------------------------------------------
     Camera & Rendering
     ------------------------------------------------------------------------ */

  function findNearestWalkableTile(tx, ty) {
    const clampedX = Math.max(PLAY_BOUNDS.minX, Math.min(PLAY_BOUNDS.maxX, Math.round(tx)));
    const clampedY = Math.max(PLAY_BOUNDS.minY, Math.min(PLAY_BOUNDS.maxY, Math.round(ty)));
    if (!solid[clampedY][clampedX] && !isDoorTile(clampedX, clampedY)) return { x: clampedX, y: clampedY };

    for (let radius = 1; radius <= 6; radius++) {
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = clampedX + dx;
          const ny = clampedY + dy;
          if (nx < PLAY_BOUNDS.minX || nx > PLAY_BOUNDS.maxX || ny < PLAY_BOUNDS.minY || ny > PLAY_BOUNDS.maxY) continue;
          if (!solid[ny][nx] && !isDoorTile(nx, ny)) return { x: nx, y: ny };
        }
      }
    }
    return { x: MAP.PLAYER_SPAWN.x, y: MAP.PLAYER_SPAWN.y };
  }

  function clampCamera(x, y) {
    const tilePx = TILE_SIZE * state.scale;
    const worldPxW = COLS * tilePx;
    const worldPxH = ROWS * tilePx;

    return {
      x:
        worldPxW <= state.viewportW
          ? -(state.viewportW - worldPxW) / 2
          : Math.max(0, Math.min(worldPxW - state.viewportW, x)),
      y:
        worldPxH <= state.viewportH
          ? -(state.viewportH - worldPxH) / 2
          : Math.max(0, Math.min(worldPxH - state.viewportH, y)),
    };
  }

  function snapCameraToPlayer() {
    const targetX = (player.px + TILE_SIZE / 2) * state.scale - state.viewportW / 2;
    const targetY = (player.py + TILE_SIZE / 2) * state.scale - state.viewportH / 2;
    const clamped = clampCamera(targetX, targetY);
    state.camX = clamped.x;
    state.camY = clamped.y;
    state.cameraFree = false;
    state.camVelX = 0;
    state.camVelY = 0;
  }

  function applyOrientationLayout(nextOrientation) {
    if (nextOrientation === activeOrientation || !LAYOUTS[nextOrientation]) return;

    const oldBounds = PLAY_BOUNDS;
    const oldW = oldBounds.maxX - oldBounds.minX || 1;
    const oldH = oldBounds.maxY - oldBounds.minY || 1;
    const normX = (player.tx - oldBounds.minX) / oldW;
    const normY = (player.ty - oldBounds.minY) / oldH;

    // Landscape -> Portrait rotates 90° CW; Portrait -> Landscape rotates 90° CCW
    const rotNormX = nextOrientation === "portrait" ? 1 - normY : normY;
    const rotNormY = nextOrientation === "portrait" ? normX : 1 - normX;

    activeOrientation = nextOrientation;
    MAP = LAYOUTS[activeOrientation];
    ({ COLS, ROWS, TILE_SIZE, PLAY_BOUNDS, ROAD_BOUNDS, ROADS, BLOCKS, PARKS = [], PROPS = [], BUILDINGS, solid, NPCS } = MAP);

    groundCache.width = COLS * TILE_SIZE;
    groundCache.height = ROWS * TILE_SIZE;
    state.groundDirty = true;

    const mappedX = PLAY_BOUNDS.minX + rotNormX * (PLAY_BOUNDS.maxX - PLAY_BOUNDS.minX);
    const mappedY = PLAY_BOUNDS.minY + rotNormY * (PLAY_BOUNDS.maxY - PLAY_BOUNDS.minY);
    const spawn = findNearestWalkableTile(mappedX, mappedY);

    player.tx = spawn.x;
    player.ty = spawn.y;
    player.fromX = spawn.x;
    player.fromY = spawn.y;
    player.toX = spawn.x;
    player.toY = spawn.y;
    player.px = spawn.x * TILE_SIZE;
    player.py = spawn.y * TILE_SIZE;
    player.moving = false;
    player.moveProgress = 0;
    player.path = [];
    state.clickTarget = null;
    state.hoverBuilding = null;
    state.hoverNpc = null;

    npcs = createNpcEntities(NPCS);
    if (state.activeDialogue) {
      const updatedNpc = npcs.find((n) => n.id === state.activeDialogue.npc.id);
      if (updatedNpc) state.activeDialogue.npc = updatedNpc;
    }
    if (state.autoWalkBuildingId) {
      planPathToBuilding(state.autoWalkBuildingId);
    }
    updateZoneLabel();
  }

  function resizeCanvas() {
    state.viewportW = window.innerWidth;
    state.viewportH = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const nextOrientation = detectOrientation(state.viewportW, state.viewportH);
    const orientationChanged = nextOrientation !== activeOrientation;

    if (state.viewportW < 540) state.scale = nextOrientation === "portrait" ? 1.02 : 1.12;
    else if (state.viewportW < 1100) state.scale = 1.25;
    else if (state.viewportW >= 1500) state.scale = 1.38;
    else state.scale = 1.3;

    if (orientationChanged) {
      applyOrientationLayout(nextOrientation);
      snapCameraToPlayer();
    } else if (state.cameraFree) {
      const clamped = clampCamera(state.camX, state.camY);
      state.camX = clamped.x;
      state.camY = clamped.y;
    }

    canvas.width = Math.floor(state.viewportW * dpr);
    canvas.height = Math.floor(state.viewportH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function updateCamera(dt) {
    if (state.cameraFree) {
      if (!state.isPanning && (state.camVelX !== 0 || state.camVelY !== 0)) {
        const nextX = state.camX + state.camVelX * dt;
        const nextY = state.camY + state.camVelY * dt;
        const clamped = clampCamera(nextX, nextY);
        if (clamped.x !== nextX) state.camVelX = 0;
        if (clamped.y !== nextY) state.camVelY = 0;
        state.camX = clamped.x;
        state.camY = clamped.y;

        const decay = Math.exp(-8.5 * dt);
        state.camVelX *= decay;
        state.camVelY *= decay;
        if (Math.hypot(state.camVelX, state.camVelY) < 12) {
          state.camVelX = 0;
          state.camVelY = 0;
        }
      } else {
        const clamped = clampCamera(state.camX, state.camY);
        state.camX = clamped.x;
        state.camY = clamped.y;
      }
      return;
    }

    const targetX = (player.px + TILE_SIZE / 2) * state.scale - state.viewportW / 2;
    const targetY = (player.py + TILE_SIZE / 2) * state.scale - state.viewportH / 2;
    const clamped = clampCamera(targetX, targetY);

    const lerp = Math.min(1, dt * 10);
    state.camX += (clamped.x - state.camX) * lerp;
    state.camY += (clamped.y - state.camY) * lerp;
  }

  function drawBuilding(b, tilePx) {
    const im = images[`b_${b.id}`];
    const rect = getBuildingVisualRect(b);
    const dx = Math.round(rect.x * state.scale - state.camX);
    const dy = Math.round(rect.y * state.scale - state.camY);
    const dw = Math.round(rect.w * state.scale);
    const dh = Math.round(rect.h * state.scale);
    const isHovered = state.hoverBuilding && state.hoverBuilding.id === b.id;

    const alpha = buildingOpacity[b.id] ?? 1;

    // Soft minimalist architectural shadow
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(18, 24, 34, 0.28)";
    ctx.beginPath();
    ctx.roundRect(dx + 8, dy + dh - Math.round(tilePx * 0.65), dw, Math.round(tilePx * 0.72), 8);
    ctx.fill();
    ctx.restore();

    // Detailed thematic building sprite (fades cleanly when player walks behind it!)
    if (im && im.complete && im.naturalWidth > 0) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      if (isHovered && alpha < 0.85) {
        // Two translucent silhouette-glow passes keep the building see-through (~41%) while matching full hover glow
        const passAlpha = Math.max(0.22, alpha * 0.68);
        ctx.globalAlpha = passAlpha;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 26;
        ctx.drawImage(im, dx, dy, dw, dh);
        ctx.drawImage(im, dx, dy, dw, dh);
      } else {
        ctx.globalAlpha = alpha;
        if (isHovered) {
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 22;
        }
        ctx.drawImage(im, dx, dy, dw, dh);
      }
      ctx.restore();
    }

    // Signature live building FX (rooftop/window animations — independent of integrated sign layer)
    ctx.save();
    ctx.globalAlpha = alpha;
    if (b.fx === "signal") {
      const mastX = dx + dw * 0.61;
      const mastY = dy + dh * 0.08;
      for (let i = 0; i < 3; i++) {
        const phase = (state.time * 0.7 + i * 0.33) % 1;
        ctx.strokeStyle = `rgba(78, 168, 222, ${(1 - phase) * 0.85})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mastX, mastY, 6 + phase * 32, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (b.fx === "crypto") {
      const cx = dx + dw * 0.5;
      const cy = dy + dh * 0.14;
      const pulse = 0.55 + Math.sin(state.time * 3.2) * 0.25;
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
      grad.addColorStop(0, `rgba(118, 232, 255, ${pulse * 0.65})`);
      grad.addColorStop(0.55, `rgba(155, 114, 255, ${pulse * 0.35})`);
      grad.addColorStop(1, "rgba(155, 114, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.fx === "postal") {
      const px = dx + dw * 0.16;
      const py = dy + dh * 0.77;
      if (Math.sin(state.time * 3.6) > -0.2) {
        ctx.fillStyle = "rgba(86, 226, 255, 0.78)";
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.fx === "crm") {
      const cx = dx + dw * 0.5;
      const cy = dy + dh * 0.045;
      const pulse = 0.5 + Math.sin(state.time * 3.4) * 0.3;
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
      grad.addColorStop(0, `rgba(110, 231, 148, ${pulse * 0.78})`);
      grad.addColorStop(0.6, `rgba(87, 204, 120, ${pulse * 0.32})`);
      grad.addColorStop(1, "rgba(87, 204, 120, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.fx === "web") {
      const cx = dx + dw * 0.872;
      const cy = dy + dh * 0.082;
      const pulse = 0.52 + Math.sin(state.time * 3.8) * 0.32;
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 18);
      grad.addColorStop(0, `rgba(249, 168, 212, ${pulse * 0.85})`);
      grad.addColorStop(0.55, `rgba(236, 72, 153, ${pulse * 0.38})`);
      grad.addColorStop(1, "rgba(236, 72, 153, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.fx === "hardware") {
      // Live glowing oscilloscope sine wave inside left lab window
      const oscX = dx + dw * 0.172;
      const oscY = dy + dh * 0.762;
      const oscW = dw * 0.05;
      ctx.strokeStyle = "rgba(92, 255, 168, 0.92)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const px = oscX + (i / 10) * oscW;
        const py = oscY + Math.sin(state.time * 7 + i * 0.9) * 2.5;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Separate Integrated Architectural Signboard Layer (illuminates independently on hover!)
    drawIntegratedSign(b, dx, dy, dw, dh, alpha);

    // Floating [SPACE · Enter] prompt only when player stands right at the entrance
    drawEntrancePrompt(b, dx, dw, tilePx);
  }

  function hexToRgba(hex, a) {
    const h = hex.replace("#", "");
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const bl = parseInt(h.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${bl}, ${a})`;
  }

  function drawIntegratedSign(b, dx, dy, dw, dh, alpha) {
    const sign = b.sign;
    if (!sign) return;

    const glow = buildingSignGlow[b.id] ?? 0;
    const sx = dx + sign.rx * dw;
    const sy = dy + sign.ry * dh;
    const sw = sign.rw * dw;
    const sh = sign.rh * dh;

    // Separate layer alpha: faceplate stays translucent when player is behind, while hover glow/icon/text illuminate vividly!
    const faceAlpha = alpha < 0.8 ? Math.min(0.62, alpha + glow * 0.24) : 1.0;
    const contentAlpha = Math.min(1, alpha + glow * (0.96 - alpha));

    ctx.save();
    ctx.globalAlpha = faceAlpha;

    // 1. Subtle ambient light spill onto the building facade beneath the sign when hovered
    if (glow > 0.02) {
      ctx.save();
      ctx.globalAlpha = contentAlpha;
      const spillGrad = ctx.createRadialGradient(
        sx + sw / 2,
        sy + sh * 0.65,
        sh * 0.2,
        sx + sw / 2,
        sy + sh * 0.85,
        sw * 0.56
      );
      spillGrad.addColorStop(0, hexToRgba(sign.glow, 0.34 * glow));
      spillGrad.addColorStop(0.55, hexToRgba(sign.accent, 0.14 * glow));
      spillGrad.addColorStop(1, hexToRgba(sign.accent, 0));
      ctx.fillStyle = spillGrad;
      ctx.fillRect(sx - 18, sy - 10, sw + 36, sh + 34);
      ctx.restore();
    }

    // 2. Backlit recessed architectural sign faceplate
    ctx.save();
    if (glow > 0.02) {
      ctx.shadowColor = sign.glow;
      ctx.shadowBlur = 16 * glow;
    }
    ctx.fillStyle = sign.bg;
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, 2.5);
    ctx.fill();

    // Inner backlit LED wash (subtle resting glow -> vivid illuminated panel on hover)
    const backGrad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    backGrad.addColorStop(0, hexToRgba(sign.glow, 0.12 + 0.32 * glow));
    backGrad.addColorStop(0.5, hexToRgba(sign.accent, 0.06 + 0.22 * glow));
    backGrad.addColorStop(1, hexToRgba(sign.accent, 0.16 + 0.36 * glow));
    ctx.fillStyle = backGrad;
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, 2.5);
    ctx.fill();

    // Subtle glass top-half reflection sheen
    ctx.fillStyle = `rgba(255, 255, 255, ${0.06 + 0.07 * glow})`;
    ctx.beginPath();
    ctx.roundRect(sx + 1, sy + 1, sw - 2, sh * 0.42, [2, 2, 0, 0]);
    ctx.fill();

    // Crisp luminous inner architectural border
    ctx.globalAlpha = contentAlpha;
    ctx.strokeStyle = hexToRgba(glow > 0.1 ? sign.glow : sign.accent, 0.42 + 0.58 * glow);
    ctx.lineWidth = glow > 0.1 ? 1.5 : 1;
    ctx.beginPath();
    ctx.roundRect(sx + 0.5, sy + 0.5, sw - 1, sh - 1, 2.5);
    ctx.stroke();
    ctx.restore();

    ctx.globalAlpha = contentAlpha;

    // 3. Layout Icon + Architectural Typography cleanly centered inside the sign recess
    const padX = Math.max(5, sh * 0.28);
    const iconIm = images[`icon_${b.id}`];
    const hasIcon = Boolean(iconIm && iconIm.complete && iconIm.naturalWidth > 0);
    const iconTargetH = sh * (sign.iconOverflow || 0.96);
    const iconW = hasIcon ? iconTargetH * (iconIm.naturalWidth / iconIm.naturalHeight) : sh * 0.72;
    const gap = Math.max(5, sh * 0.24);
    const maxTextW = Math.max(24, sw - padX * 2 - iconW - gap);

    const lines = sign.lines || [b.id.toUpperCase()];
    const isMulti = lines.length > 1;
    let fontSize = isMulti ? Math.max(7.5, sh * 0.38) : Math.max(8.5, sh * 0.46);
    ctx.font = `700 ${fontSize.toFixed(1)}px "IBM Plex Sans", -apple-system, BlinkMacSystemFont, sans-serif`;

    // Auto-fit font size so text never clips at any viewport zoom level
    let widestLine = 0;
    for (const line of lines) widestLine = Math.max(widestLine, ctx.measureText(line).width);
    if (widestLine > maxTextW) {
      fontSize = Math.max(6.8, fontSize * (maxTextW / widestLine));
      ctx.font = `700 ${fontSize.toFixed(1)}px "IBM Plex Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
      widestLine = 0;
      for (const line of lines) widestLine = Math.max(widestLine, ctx.measureText(line).width);
    }

    const groupW = iconW + gap + widestLine;
    const startX = sx + (sw - groupW) / 2;
    const iconX = startX;
    const iconY = sy + (sh - iconTargetH) / 2;

    // Draw building emblem icon on the separate sign layer (glows brightly on hover!)
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (glow > 0.02) {
      ctx.shadowColor = sign.glow;
      ctx.shadowBlur = 12 * glow;
    } else {
      ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
      ctx.shadowBlur = 3;
      ctx.shadowOffsetY = 1;
    }
    if (hasIcon) {
      ctx.drawImage(iconIm, iconX, iconY, iconW, iconTargetH);
    } else {
      drawEntranceIcon(ctx, b.icon, iconX + iconW / 2, sy + sh / 2, sh * 0.34, "#ffffff");
    }
    ctx.restore();

    // Draw crisp backlit architectural typography
    ctx.save();
    ctx.textAlign = isMulti ? "center" : "left";
    ctx.textBaseline = "middle";
    const textX = isMulti ? startX + iconW + gap + widestLine / 2 : startX + iconW + gap;

    if (glow > 0.02) {
      ctx.shadowColor = sign.glow;
      ctx.shadowBlur = 10 * glow;
    } else {
      ctx.shadowColor = "rgba(8, 12, 20, 0.85)";
      ctx.shadowBlur = 2;
      ctx.shadowOffsetY = 1;
    }

    ctx.fillStyle = glow > 0.35 ? "#ffffff" : sign.text;
    if (isMulti) {
      const lineStep = fontSize * 1.08;
      const topY = sy + sh / 2 - ((lines.length - 1) * lineStep) / 2 + 0.5;
      lines.forEach((line, idx) => {
        ctx.fillText(line, textX, topY + idx * lineStep);
      });
    } else {
      ctx.fillText(lines[0], textX, sy + sh / 2 + 0.5);
    }
    ctx.restore();

    ctx.restore();
  }

  function drawEntrancePrompt(b, dx, dw, tilePx) {
    if (isOverlayOpen()) return;
    if (Math.abs(player.tx - b.front.x) > 1 || player.ty !== b.front.y) return;

    const centerX = Math.round(dx + dw / 2);
    const doorY = Math.round((b.y + b.h) * tilePx - state.camY);
    const promptText = t("hud.enterPrompt");
    const bob = Math.sin(state.time * 4) * 2;

    ctx.save();
    ctx.font = '700 10px "JetBrains Mono", monospace';
    const pw = ctx.measureText(promptText).width + 14;
    const ppx = Math.round(centerX - pw / 2);
    const ppy = Math.round(doorY + 4 + bob);

    ctx.fillStyle = "#f4b942";
    ctx.beginPath();
    ctx.roundRect(ppx, ppy, pw, 19, 5);
    ctx.fill();
    ctx.strokeStyle = "#161b26";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#161b26";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(promptText, ppx + pw / 2, ppy + 10);
    ctx.restore();
  }

  function drawCharacter(entity, tilePx, labelText = null, accentColor = null) {
    const ts = images.tileset;
    if (!ts || !ts.complete) return;

    const baseCol = CHAR_DIR_BASE_COL[entity.dir] ?? 0;
    let frameOffset = 0;
    if (entity.moving) {
      if (entity.moveProgress < 0.22 || entity.moveProgress > 0.82) frameOffset = 0;
      else frameOffset = entity.stepCount % 2 === 0 ? 1 : 2;
    }

    const dx = Math.round(entity.px * state.scale - state.camX);
    const dy = Math.round(entity.py * state.scale - state.camY) - Math.round(tilePx * 0.14);

    ctx.fillStyle = "rgba(18, 24, 34, 0.3)";
    ctx.beginPath();
    ctx.ellipse(dx + tilePx / 2, dy + tilePx * 0.96, tilePx * 0.28, tilePx * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      ts,
      (baseCol + frameOffset) * TILE_SIZE,
      entity.charRow * TILE_SIZE,
      TILE_SIZE,
      TILE_SIZE,
      dx,
      dy,
      Math.ceil(tilePx),
      Math.ceil(tilePx)
    );

    if (labelText) {
      const isHovered = state.hoverNpc && state.hoverNpc.id === entity.id;
      ctx.save();
      ctx.font = '700 11px "JetBrains Mono", monospace';
      const tw = ctx.measureText(labelText).width;
      const bw = tw + 16;
      const bh = 20;
      const bx = Math.round(dx + tilePx / 2 - bw / 2);
      const by = Math.round(dy - bh - 5);

      ctx.fillStyle = isHovered ? accentColor || "#76acd6" : "rgba(22, 27, 38, 0.9)";
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 5);
      ctx.fill();
      ctx.strokeStyle = isHovered ? "#ffffff" : accentColor || "#e9e4d5";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = isHovered ? "#161b26" : "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(labelText, bx + bw / 2, by + bh / 2 + 0.5);
      ctx.restore();
    }
  }

  function drawNearbyNpcPrompt(tilePx) {
    if (isOverlayOpen()) return;
    const near = getNearbyInteraction();
    if (!near || near.type !== "npc") return;

    const npc = near.target;
    const text = t("hud.talkPrompt");
    const bob = Math.sin(state.time * 4) * 2;

    ctx.save();
    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    const pw = ctx.measureText(text).width + 16;
    const px = Math.round(npc.px * state.scale - state.camX + tilePx / 2 - pw / 2);
    const py = Math.round(npc.py * state.scale - state.camY - 46 + bob);

    ctx.fillStyle = "#f4b942";
    ctx.beginPath();
    ctx.roundRect(px, py, pw, 20, 5);
    ctx.fill();
    ctx.strokeStyle = "#161b26";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#161b26";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, px + pw / 2, py + 10.5);
    ctx.restore();
  }

  function drawClickTarget(tilePx) {
    if (!state.clickTarget) return;
    const { x, y } = state.clickTarget;
    const cx = Math.round((x + 0.5) * tilePx - state.camX);
    const cy = Math.round((y + 0.5) * tilePx - state.camY);
    const pulse = 0.24 + Math.abs(Math.sin(state.time * 6)) * 0.12;
    ctx.strokeStyle = "#f4b942";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, tilePx * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  function renderMinimap() {
    if (!minimapCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 136;
    const backingSize = Math.round(size * dpr);
    if (minimapCanvas.width !== backingSize || minimapCanvas.height !== backingSize) {
      minimapCanvas.width = backingSize;
      minimapCanvas.height = backingSize;
    }

    const r = size / 2;
    const halfW = (PLAY_BOUNDS.maxX - PLAY_BOUNDS.minX + 1) / 2;
    const halfH = (PLAY_BOUNDS.maxY - PLAY_BOUNDS.minY + 1) / 2;
    const s = (r - 4) / Math.hypot(halfW, halfH);
    const centerTileX = (PLAY_BOUNDS.minX + PLAY_BOUNDS.maxX + 1) / 2;
    const centerTileY = (PLAY_BOUNDS.minY + PLAY_BOUNDS.maxY + 1) / 2;
    const ox = r - centerTileX * s;
    const oy = r - centerTileY * s;

    minimapCtx.save();
    minimapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    minimapCtx.clearRect(0, 0, size, size);

    // Clip to perfect circle
    minimapCtx.beginPath();
    minimapCtx.arc(r, r, r, 0, Math.PI * 2);
    minimapCtx.clip();

    // Surrounding golden wheat field
    minimapCtx.fillStyle = "#cfa032";
    minimapCtx.fillRect(0, 0, size, size);

    // Horizontal exits (desktop) extending to left & right circle edges
    for (const ey of ROADS.exitRows || []) {
      minimapCtx.fillStyle = "#a39472";
      minimapCtx.fillRect(0, oy + (ey - 1) * s, size, 4 * s);
      minimapCtx.fillStyle = "#363c48";
      minimapCtx.fillRect(0, oy + ey * s, size, 2 * s);
    }

    // Vertical exits (mobile portrait) extending to top & bottom circle edges
    for (const ex of ROADS.exitCols || []) {
      minimapCtx.fillStyle = "#a39472";
      minimapCtx.fillRect(ox + (ex - 1) * s, 0, 4 * s, size);
      minimapCtx.fillStyle = "#363c48";
      minimapCtx.fillRect(ox + ex * s, 0, 2 * s, size);
    }

    // 1-tile walkable rural roadside shoulder ring
    minimapCtx.fillStyle = "#a39472";
    minimapCtx.fillRect(
      ox + PLAY_BOUNDS.minX * s,
      oy + PLAY_BOUNDS.minY * s,
      (PLAY_BOUNDS.maxX - PLAY_BOUNDS.minX + 1) * s,
      (PLAY_BOUNDS.maxY - PLAY_BOUNDS.minY + 1) * s
    );

    // City asphalt road network
    minimapCtx.fillStyle = "#363c48";
    minimapCtx.fillRect(
      ox + ROAD_BOUNDS.minX * s,
      oy + ROAD_BOUNDS.minY * s,
      (ROAD_BOUNDS.maxX - ROAD_BOUNDS.minX + 1) * s,
      (ROAD_BOUNDS.maxY - ROAD_BOUNDS.minY + 1) * s
    );

    for (const blk of BLOCKS) {
      minimapCtx.fillStyle = "#d5d0c4";
      minimapCtx.fillRect(ox + blk.x * s, oy + blk.y * s, blk.w * s, blk.h * s);
    }

    for (const pk of PARKS) {
      minimapCtx.fillStyle = "#529e5e";
      minimapCtx.fillRect(ox + (pk.x + 0.8) * s, oy + (pk.y + 0.8) * s, (pk.w - 1.6) * s, (pk.h - 1.6) * s);
    }

    for (const b of BUILDINGS) {
      minimapCtx.fillStyle = b.color;
      minimapCtx.fillRect(ox + b.x * s, oy + b.y * s, b.w * s, b.h * s);
    }

    for (const npc of npcs) {
      const nx = ox + (npc.px / TILE_SIZE + 0.5) * s;
      const ny = oy + (npc.py / TILE_SIZE + 0.5) * s;
      minimapCtx.fillStyle = "#f4b942";
      minimapCtx.strokeStyle = "#161b26";
      minimapCtx.lineWidth = 1;
      minimapCtx.beginPath();
      minimapCtx.arc(nx, ny, 2.2, 0, Math.PI * 2);
      minimapCtx.fill();
      minimapCtx.stroke();
    }

    const px = ox + (player.px / TILE_SIZE + 0.5) * s;
    const py = oy + (player.py / TILE_SIZE + 0.5) * s;
    minimapCtx.fillStyle = "#ffffff";
    minimapCtx.strokeStyle = "#161b26";
    minimapCtx.lineWidth = 1.25;
    minimapCtx.beginPath();
    minimapCtx.arc(px, py, 3, 0, Math.PI * 2);
    minimapCtx.fill();
    minimapCtx.stroke();

    minimapCtx.restore();
  }

  /* ------------------------------------------------------------------------
     Interactive Illustrated Regional Map (Mountains, Forests, Fields, Water,
     and ABIBABU Town Nestled in the Central Golden Wheat Plain)
     ------------------------------------------------------------------------ */

  function createSeededRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function traceSmoothClosedPath(c, pts) {
    if (!pts.length) return;
    c.beginPath();
    const len = pts.length;
    const firstMidX = (pts[len - 1][0] + pts[0][0]) / 2;
    const firstMidY = (pts[len - 1][1] + pts[0][1]) / 2;
    c.moveTo(firstMidX, firstMidY);
    for (let i = 0; i < len; i++) {
      const cur = pts[i];
      const next = pts[(i + 1) % len];
      c.quadraticCurveTo(cur[0], cur[1], (cur[0] + next[0]) / 2, (cur[1] + next[1]) / 2);
    }
    c.closePath();
  }

  function traceRiverPath(c) {
    c.beginPath();
    c.moveTo(612, 82);
    c.bezierCurveTo(632, 138, 695, 162, 718, 224);
    c.bezierCurveTo(738, 276, 728, 344, 678, 396);
    c.bezierCurveTo(636, 440, 566, 464, 492, 476);
  }

  function traceOutflowRiverPath(c) {
    c.beginPath();
    c.moveTo(278, 514);
    c.bezierCurveTo(234, 534, 198, 554, 152, 586);
  }

  function traceMainHighwayPath(c) {
    c.beginPath();
    c.moveTo(-10, 294);
    c.bezierCurveTo(108, 282, 194, 310, 276, 304);
    c.lineTo(664, 304);
    c.bezierCurveTo(746, 304, 830, 326, 970, 296);
  }

  function drawRegionMountainPeak(c, cx, baseY, halfW, height, snowRatio = 0.38, hueShift = 0) {
    const tipX = cx + (hueShift * 4);
    const tipY = baseY - height;
    const ridgeX = cx + halfW * 0.08;
    const ridgeY = baseY - height * 0.28;

    // Soft cast shadow on terrain to the lower-right
    c.save();
    c.fillStyle = "rgba(22, 34, 24, 0.24)";
    c.beginPath();
    c.moveTo(cx - halfW * 0.55, baseY + 2);
    c.lineTo(cx + halfW * 1.18, baseY + 8);
    c.lineTo(cx + halfW * 0.72, baseY - height * 0.22);
    c.closePath();
    c.fill();

    // Sunlit left rocky face
    const leftGrad = c.createLinearGradient(cx - halfW, tipY, ridgeX, baseY);
    leftGrad.addColorStop(0, "#9aa3b2");
    leftGrad.addColorStop(0.55, "#7c8596");
    leftGrad.addColorStop(1, "#5d6870");
    c.fillStyle = leftGrad;
    c.beginPath();
    c.moveTo(cx - halfW, baseY);
    c.lineTo(tipX, tipY);
    c.lineTo(ridgeX, ridgeY);
    c.lineTo(cx - halfW * 0.04, baseY);
    c.closePath();
    c.fill();

    // Cool shaded right rocky face
    const rightGrad = c.createLinearGradient(tipX, tipY, cx + halfW, baseY);
    rightGrad.addColorStop(0, "#5e687c");
    rightGrad.addColorStop(0.55, "#464f62");
    rightGrad.addColorStop(1, "#37414f");
    c.fillStyle = rightGrad;
    c.beginPath();
    c.moveTo(tipX, tipY);
    c.lineTo(cx + halfW, baseY);
    c.lineTo(cx - halfW * 0.04, baseY);
    c.lineTo(ridgeX, ridgeY);
    c.closePath();
    c.fill();

    // Crisp snow-capped summit (lit left + cool blue-white right)
    if (snowRatio > 0.14) {
      const sY = tipY + height * snowRatio;
      const sL = tipX - halfW * snowRatio * 0.96;
      const sR = tipX + halfW * snowRatio * 0.98;
      const sMidX = tipX + (ridgeX - tipX) * (snowRatio / 0.72);

      c.fillStyle = "#f2f6fb";
      c.beginPath();
      c.moveTo(tipX, tipY);
      c.lineTo(sL, sY);
      c.lineTo(sL + (sMidX - sL) * 0.45, sY - 5);
      c.lineTo(sMidX, sY + 4);
      c.closePath();
      c.fill();

      c.fillStyle = "#c3d3e6";
      c.beginPath();
      c.moveTo(tipX, tipY);
      c.lineTo(sMidX, sY + 4);
      c.lineTo(sMidX + (sR - sMidX) * 0.52, sY - 4);
      c.lineTo(sR, sY + 1);
      c.closePath();
      c.fill();
    }

    // Subtle ridge contour edge
    c.strokeStyle = "rgba(25, 32, 42, 0.35)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(cx - halfW, baseY);
    c.lineTo(tipX, tipY);
    c.lineTo(cx + halfW, baseY);
    c.stroke();
    c.restore();
  }

  function drawRegionTree(c, x, y, kind, scale) {
    c.save();
    // Ground shadow
    c.fillStyle = "rgba(18, 30, 18, 0.28)";
    c.beginPath();
    c.ellipse(x + 2 * scale, y + 2 * scale, 6.5 * scale, 3 * scale, 0, 0, Math.PI * 2);
    c.fill();

    if (kind === "pine") {
      // Trunk
      c.fillStyle = "#4d3623";
      c.fillRect(x - 1.2 * scale, y - 2 * scale, 2.4 * scale, 4.2 * scale);

      // 2-tier layered spruce foliage
      c.fillStyle = "#1f5934";
      c.beginPath();
      c.moveTo(x, y - 14.5 * scale);
      c.lineTo(x - 6.8 * scale, y - 1.5 * scale);
      c.lineTo(x + 6.8 * scale, y - 1.5 * scale);
      c.closePath();
      c.fill();

      c.fillStyle = "#2d7544";
      c.beginPath();
      c.moveTo(x, y - 16.5 * scale);
      c.lineTo(x - 5.2 * scale, y - 6.2 * scale);
      c.lineTo(x + 5.2 * scale, y - 6.2 * scale);
      c.closePath();
      c.fill();

      // Sunlit left needle highlight
      c.fillStyle = "#4b9958";
      c.beginPath();
      c.moveTo(x, y - 16.5 * scale);
      c.lineTo(x - 4.4 * scale, y - 6.8 * scale);
      c.lineTo(x - 0.5 * scale, y - 7.5 * scale);
      c.closePath();
      c.fill();
    } else {
      // Deciduous oak / birch grove tree
      c.fillStyle = "#5c4228";
      c.fillRect(x - 1.3 * scale, y - 3 * scale, 2.6 * scale, 4.8 * scale);

      c.fillStyle = "#296b38";
      c.beginPath();
      c.arc(x + 1 * scale, y - 6.5 * scale, 6.2 * scale, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "#3f8d47";
      c.beginPath();
      c.arc(x - 1.4 * scale, y - 8.2 * scale, 5.4 * scale, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "#6bb558";
      c.beginPath();
      c.arc(x - 2.6 * scale, y - 10 * scale, 3 * scale, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  function buildRegionMapCache(dpr) {
    regionMapCache.width = Math.round(RM_W * dpr);
    regionMapCache.height = Math.round(RM_H * dpr);
    regionMapCacheDpr = dpr;
    const c = regionMapCache.getContext("2d");
    const rng = createSeededRng(20261226);

    c.save();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Sunlit pastoral valley ground + subtle lawn texture
    const bgGrad = c.createLinearGradient(0, 0, 0, RM_H);
    bgGrad.addColorStop(0, "#5e854d");
    bgGrad.addColorStop(0.35, "#749e56");
    bgGrad.addColorStop(0.75, "#6b9550");
    bgGrad.addColorStop(1, "#5c844a");
    c.fillStyle = bgGrad;
    c.fillRect(0, 0, RM_W, RM_H);

    if (images.tex_lawn && images.tex_lawn.complete && images.tex_lawn.naturalWidth > 0) {
      c.save();
      c.globalAlpha = 0.24;
      const pw = Math.round(images.tex_lawn.naturalWidth * 0.45);
      const ph = Math.round(images.tex_lawn.naturalHeight * 0.45);
      for (let py = 0; py < RM_H; py += ph) {
        for (let px = 0; px < RM_W; px += pw) {
          c.drawImage(images.tex_lawn, px, py, pw, ph);
        }
      }
      c.restore();
    }

    // Soft organic rolling meadow hills
    const hills = [
      [140, 210, 175, 76, "rgba(146, 186, 98, 0.28)"],
      [790, 240, 185, 84, "rgba(130, 174, 92, 0.25)"],
      [485, 165, 220, 72, "rgba(154, 192, 102, 0.22)"],
      [215, 455, 190, 82, "rgba(74, 110, 62, 0.22)"],
      [795, 470, 185, 86, "rgba(76, 114, 62, 0.22)"],
    ];
    for (const [hx, hy, rx, ry, col] of hills) {
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(hx, hy, rx, ry, 0, 0, Math.PI * 2);
      c.fill();
    }

    // 2. Surrounding agricultural patchwork fields (clover, barley, tilled loam, sunlit meadows)
    const outerFields = [
      { pts: [[195, 200], [315, 182], [326, 244], [202, 258]], fill: "#8eb55c", stripe: "rgba(255,255,255,0.08)", angle: 0.14 },
      { pts: [[212, 342], [316, 336], [304, 412], [198, 404]], fill: "#9e8154", stripe: "rgba(62,42,18,0.16)", angle: -0.08 },
      { pts: [[578, 172], [678, 184], [698, 252], [588, 242]], fill: "#c8a94a", stripe: "rgba(120,86,20,0.14)", angle: 0.2 },
      { pts: [[568, 368], [674, 362], [646, 434], [552, 428]], fill: "#92b45d", stripe: "rgba(255,255,255,0.08)", angle: -0.15 },
      { pts: [[342, 154], [472, 146], [476, 202], [344, 206]], fill: "#b9c25b", stripe: "rgba(92,102,32,0.12)", angle: 0.05 },
      { pts: [[482, 148], [588, 158], [582, 212], [478, 204]], fill: "#86aa57", stripe: "rgba(255,255,255,0.08)", angle: 0.08 },
    ];
    for (const f of outerFields) {
      c.save();
      traceSmoothClosedPath(c, f.pts);
      c.fillStyle = f.fill;
      c.fill();
      c.clip();
      c.strokeStyle = f.stripe;
      c.lineWidth = 2;
      for (let i = -180; i < 960; i += 9) {
        c.beginPath();
        c.moveTo(i, 120);
        c.lineTo(i + Math.tan(f.angle) * 380, 500);
        c.stroke();
      }
      c.restore();
      c.save();
      traceSmoothClosedPath(c, f.pts);
      c.strokeStyle = "rgba(64, 88, 42, 0.42)";
      c.lineWidth = 1.5;
      c.stroke();
      c.restore();
    }

    // 3. Vast Central Golden Ukrainian Wheat Plain (surrounding ABIBABU Town!)
    const wheatPoly = [
      [272, 214],
      [372, 184],
      [496, 178],
      [614, 198],
      [678, 254],
      [672, 346],
      [618, 404],
      [506, 428],
      [376, 422],
      [282, 386],
      [252, 314],
    ];

    // Warm soil & golden rim around the wheat plain
    c.save();
    traceSmoothClosedPath(c, wheatPoly);
    c.lineWidth = 10;
    c.strokeStyle = "rgba(136, 102, 36, 0.52)";
    c.stroke();
    c.clip();

    const wGrad = c.createRadialGradient(480, 302, 30, 480, 302, 240);
    wGrad.addColorStop(0, "#e6b843");
    wGrad.addColorStop(0.65, "#d49f2d");
    wGrad.addColorStop(1, "#be8a22");
    c.fillStyle = wGrad;
    c.fillRect(230, 165, 480, 290);

    if (images.tex_wheat && images.tex_wheat.complete && images.tex_wheat.naturalWidth > 0) {
      c.globalAlpha = 0.72;
      const pw = Math.round(images.tex_wheat.naturalWidth * 0.36);
      const ph = Math.round(images.tex_wheat.naturalHeight * 0.36);
      for (let py = 165; py < 455; py += ph) {
        for (let px = 230; px < 710; px += pw) {
          c.drawImage(images.tex_wheat, px, py, pw, ph);
        }
      }
      c.globalAlpha = 1;
    }

    // Subtle sunlit harvest rows & grassy parcel dividers across the wheat plain
    c.strokeStyle = "rgba(255, 232, 145, 0.24)";
    c.lineWidth = 1.6;
    for (let y = 186; y < 428; y += 11) {
      c.beginPath();
      c.moveTo(250, y);
      c.lineTo(688, y + (y % 22 === 0 ? 4 : -3));
      c.stroke();
    }
    c.strokeStyle = "rgba(110, 96, 44, 0.45)";
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(395, 178);
    c.lineTo(392, 426);
    c.moveTo(574, 186);
    c.lineTo(568, 418);
    c.stroke();
    c.restore();

    // 4. Water Bodies: Winding Azure River, Mirror Lake, Western Forest Pond, Eastern Lagoon
    const mirrorLakePts = [
      [252, 474],
      [318, 444],
      [414, 448],
      [496, 468],
      [512, 514],
      [448, 548],
      [346, 552],
      [256, 526],
    ];
    const westPondPts = [
      [118, 368],
      [152, 352],
      [188, 368],
      [182, 400],
      [142, 408],
      [112, 392],
    ];
    const eastLagoonPts = [
      [812, 434],
      [856, 422],
      [892, 446],
      [882, 478],
      [836, 484],
      [804, 464],
    ];

    const waterPolys = [mirrorLakePts, westPondPts, eastLagoonPts];

    // 4a. Sandy/pebble shorelines & riverbanks
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = "#cbb987";
    c.lineWidth = 26;
    traceRiverPath(c);
    c.stroke();
    c.lineWidth = 22;
    traceOutflowRiverPath(c);
    c.stroke();
    for (const poly of waterPolys) {
      traceSmoothClosedPath(c, poly);
      c.fillStyle = "#cbb987";
      c.lineWidth = 10;
      c.strokeStyle = "#cbb987";
      c.stroke();
      c.fill();
    }

    // 4b. Shallow turquoise littoral edge
    c.strokeStyle = "#5ab8c9";
    c.lineWidth = 18;
    traceRiverPath(c);
    c.stroke();
    c.lineWidth = 15;
    traceOutflowRiverPath(c);
    c.stroke();
    for (const poly of waterPolys) {
      traceSmoothClosedPath(c, poly);
      c.fillStyle = "#5ab8c9";
      c.fill();
    }

    // 4c. Deep azure water fill
    const lakeGrad = c.createLinearGradient(0, 340, 0, 560);
    lakeGrad.addColorStop(0, "#3186b0");
    lakeGrad.addColorStop(1, "#22658d");
    c.strokeStyle = "#2d7ea8";
    c.lineWidth = 12;
    traceRiverPath(c);
    c.stroke();
    c.lineWidth = 10;
    traceOutflowRiverPath(c);
    c.stroke();

    for (const poly of waterPolys) {
      c.save();
      traceSmoothClosedPath(c, poly);
      c.clip();
      c.fillStyle = lakeGrad;
      c.fillRect(0, 0, RM_W, RM_H);
      // Soft inner turquoise shoreline glow
      traceSmoothClosedPath(c, poly);
      c.strokeStyle = "rgba(126, 224, 236, 0.35)";
      c.lineWidth = 5;
      c.stroke();
      c.restore();
    }

    // Tiny green pine islet inside Mirror Lake
    c.fillStyle = "#c8b684";
    c.beginPath();
    c.ellipse(342, 498, 22, 12, -0.15, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#62944c";
    c.beginPath();
    c.ellipse(342, 497, 17, 9, -0.15, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // 5. Scenic Country Dirt Trails (south to Mirror Lake jetty & north toward mountain pass)
    c.save();
    c.lineCap = "round";
    c.strokeStyle = "#b79e70";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(468, 342);
    c.bezierCurveTo(458, 386, 424, 412, 408, 452);
    c.stroke();
    c.strokeStyle = "#d1bd92";
    c.lineWidth = 2.6;
    c.setLineDash([5, 5]);
    c.stroke();
    c.setLineDash([]);

    // Small wooden pier jutting into Mirror Lake
    c.fillStyle = "#7c5632";
    c.fillRect(403, 450, 9, 15);
    c.strokeStyle = "#4d331a";
    c.lineWidth = 1;
    c.strokeRect(403, 450, 9, 15);

    // Northern scenic farm track toward foothills
    c.strokeStyle = "#b79e70";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(548, 266);
    c.bezierCurveTo(560, 212, 578, 172, 606, 138);
    c.stroke();
    c.restore();

    // 6. Main Regional East–West Asphalt Highway + River Bridge
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    // Rural gravel shoulders
    c.strokeStyle = "#a99874";
    c.lineWidth = 15;
    traceMainHighwayPath(c);
    c.stroke();
    // Asphalt surface
    c.strokeStyle = "#39404d";
    c.lineWidth = 9.5;
    traceMainHighwayPath(c);
    c.stroke();
    // Dashed center lane line
    c.strokeStyle = "rgba(242, 239, 230, 0.72)";
    c.lineWidth = 1.4;
    c.setLineDash([7, 7]);
    traceMainHighwayPath(c);
    c.stroke();
    c.setLineDash([]);

    // Arched stone bridge where the eastern highway crosses Azure River (x ≈ 719, y ≈ 307)
    const brX = 719;
    const brY = 307;
    c.save();
    c.translate(brX, brY);
    c.rotate(0.08);
    c.fillStyle = "rgba(14, 34, 48, 0.42)";
    c.fillRect(-15, -6, 30, 17);
    c.fillStyle = "#525a68";
    c.fillRect(-15, -7, 30, 14);
    c.fillStyle = "#d9d2c3";
    c.fillRect(-16, -9, 32, 3);
    c.fillRect(-16, 6, 32, 3);
    c.restore();
    c.restore();

    // 7. Dense Forests (Seeded clusters, sorted by Y for crisp 2.5D layering)
    const trees = [];
    function addForestCluster(cx, cy, rx, ry, count, kind, minScale = 0.72, maxScale = 1.15) {
      for (let i = 0; i < count; i++) {
        const angle = rng() * Math.PI * 2;
        const dist = Math.sqrt(rng());
        const tx = cx + Math.cos(angle) * rx * dist;
        const ty = cy + Math.sin(angle) * ry * dist;
        // Keep roads, town, and central lakes unobstructed
        if (Math.abs(ty - 304) < 16 && tx < 940) continue;
        if (Math.hypot((tx - 150) / 42, (ty - 380) / 30) < 1.05) continue;
        if (Math.hypot((tx - 848) / 48, (ty - 454) / 34) < 1.08) continue;
        if (Math.hypot((tx - 380) / 138, (ty - 498) / 56) < 1.02) continue;
        if (tx > 256 && tx < 684 && ty > 184 && ty < 424) continue;
        trees.push({ x: tx, y: ty, kind, scale: minScale + rng() * (maxScale - minScale) });
      }
    }

    // Northern mountain foothill pines
    addForestCluster(175, 162, 165, 36, 46, "pine", 0.72, 1.05);
    addForestCluster(445, 140, 145, 30, 34, "pine", 0.7, 1.0);
    // Northeast Emerald Forest
    addForestCluster(795, 198, 128, 66, 68, "pine", 0.78, 1.14);
    addForestCluster(700, 160, 44, 34, 18, "pine", 0.74, 1.02);
    // Western Oak & Birch Woods
    addForestCluster(105, 248, 96, 52, 42, "oak", 0.78, 1.12);
    addForestCluster(92, 438, 86, 68, 38, "oak", 0.8, 1.14);
    addForestCluster(206, 448, 36, 36, 12, "oak", 0.75, 1.02);
    // Southeast Woodland around Eastern Lagoon
    addForestCluster(768, 422, 66, 62, 34, "pine", 0.78, 1.1);
    addForestCluster(894, 512, 66, 50, 26, "oak", 0.78, 1.12);
    addForestCluster(645, 518, 96, 46, 32, "oak", 0.76, 1.1);
    // Tiny Pine Islet trees inside Mirror Lake
    trees.push({ x: 334, y: 497, kind: "pine", scale: 0.74 });
    trees.push({ x: 344, y: 494, kind: "pine", scale: 0.88 });
    trees.push({ x: 352, y: 499, kind: "pine", scale: 0.68 });

    trees.sort((a, b) => a.y - b.y);
    for (const tr of trees) drawRegionTree(c, tr.x, tr.y, tr.kind, tr.scale);

    // 8. Majestic Mountain Ranges (Northern Ridge & Eastern Crags, sorted back-to-front)
    const mountains = [
      // Back row (tall snow-capped peaks)
      [52, 118, 84, 108, 0.44, -0.3],
      [158, 112, 96, 120, 0.46, 0.2],
      [274, 106, 98, 116, 0.45, -0.15],
      [392, 112, 92, 112, 0.42, 0.3],
      [502, 104, 86, 102, 0.40, -0.2],
      [590, 94, 68, 82, 0.34, 0.1],
      // Eastern crags back row
      [786, 98, 76, 94, 0.38, -0.2],
      [882, 102, 92, 112, 0.44, 0.2],
      [962, 112, 74, 92, 0.36, -0.1],
      // Front foothills row
      [14, 152, 68, 76, 0.26, 0.1],
      [108, 146, 74, 82, 0.30, -0.2],
      [216, 140, 78, 86, 0.32, 0.15],
      [332, 134, 72, 78, 0.28, -0.1],
      [448, 132, 66, 70, 0.24, 0.2],
      [544, 126, 56, 58, 0.18, -0.1],
      [742, 124, 56, 56, 0.18, 0.15],
      [840, 128, 66, 68, 0.26, -0.15],
      [936, 138, 62, 64, 0.22, 0.1],
    ];
    mountains.sort((a, b) => a[1] - b[1]);
    for (const m of mountains) drawRegionMountainPeak(c, ...m);

    // 9. ABIBABU Town Right in the Middle of the Golden Wheat Field!
    const tx0 = RM_TOWN.cx - RM_TOWN.w / 2;
    const ty0 = RM_TOWN.cy - RM_TOWN.h / 2;

    c.save();
    // Soft ambient shadow under town district
    c.fillStyle = "rgba(48, 34, 10, 0.32)";
    c.beginPath();
    c.roundRect(tx0 - 3, ty0 - 2, RM_TOWN.w + 6, RM_TOWN.h + 7, 10);
    c.fill();

    // Rural roadside shoulder frame
    c.fillStyle = "#a99874";
    c.beginPath();
    c.roundRect(tx0, ty0, RM_TOWN.w, RM_TOWN.h, 8);
    c.fill();

    // Dark asphalt perimeter & cross-street grid
    c.fillStyle = "#363c48";
    c.beginPath();
    c.roundRect(tx0 + 4, ty0 + 4, RM_TOWN.w - 8, RM_TOWN.h - 8, 5);
    c.fill();

    // Seamless asphalt highway connections on West & East of town
    c.fillRect(tx0 - 6, RM_TOWN.cy - 5, 12, 10);
    c.fillRect(tx0 + RM_TOWN.w - 6, RM_TOWN.cy - 5, 12, 10);

    // 8 Cobblestone blocks + 8 iconic colored buildings (4x2)
    const miniColors = [
      ["#e54d42", "#57cc78", "#2ec4b6", "#9b72ff"],
      ["#f4b942", "#ff7a3d", "#ec4899", "#4ea8de"],
    ];
    const blkW = 21;
    const blkH = 20;
    const gapX = 5;
    const gapY = 8;
    const startBX = RM_TOWN.cx - (blkW * 4 + gapX * 3) / 2;
    const startBY = RM_TOWN.cy - (blkH * 2 + gapY) / 2;

    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const bx = startBX + col * (blkW + gapX);
        const by = startBY + row * (blkH + gapY);
        c.fillStyle = "#dcd6c8";
        c.beginPath();
        c.roundRect(bx, by, blkW, blkH, 2.5);
        c.fill();

        const bColor = miniColors[row][col];
        c.fillStyle = "rgba(18, 22, 30, 0.35)";
        c.fillRect(bx + 4, by + 5, blkW - 6, blkH - 8);
        c.fillStyle = bColor;
        c.fillRect(bx + 3, by + 3, blkW - 6, blkH - 8);
        // Roof sunlit top edge
        c.fillStyle = "rgba(255, 255, 255, 0.28)";
        c.fillRect(bx + 3, by + 3, blkW - 6, 3);
      }
    }
    c.restore();

    // Subtle aged cartographic inner vignette border
    const vig = c.createRadialGradient(RM_W / 2, RM_H / 2, RM_W * 0.34, RM_W / 2, RM_H / 2, RM_W * 0.62);
    vig.addColorStop(0, "rgba(16, 22, 18, 0)");
    vig.addColorStop(1, "rgba(12, 18, 24, 0.32)");
    c.fillStyle = vig;
    c.fillRect(0, 0, RM_W, RM_H);

    c.restore();
    state.regionMapDirty = false;
  }

  function drawRegionLabel(c, x, y, text, featured = false, subText = "") {
    c.save();
    c.font = featured
      ? '700 11px "Press Start 2P", ui-monospace, monospace'
      : '700 11.5px "IBM Plex Sans", system-ui, sans-serif';
    const textW = c.measureText(text).width;
    let subW = 0;
    if (subText) {
      c.font = '700 10px "JetBrains Mono", monospace';
      subW = c.measureText(subText).width;
    }
    const padX = featured ? 12 : 9;
    const bw = Math.max(textW, subW) + padX * 2;
    const bh = subText ? 36 : 22;
    const bx = Math.round(x - bw / 2);
    const by = Math.round(y - bh / 2);

    c.fillStyle = featured ? "rgba(16, 21, 32, 0.92)" : "rgba(15, 21, 30, 0.72)";
    c.beginPath();
    c.roundRect(bx, by, bw, bh, featured ? 7 : 5);
    c.fill();

    c.strokeStyle = featured ? "#f4b942" : "rgba(244, 240, 230, 0.32)";
    c.lineWidth = featured ? 1.8 : 1;
    c.stroke();

    c.textAlign = "center";
    c.textBaseline = "middle";
    if (featured) {
      c.font = '700 10.5px "Press Start 2P", ui-monospace, monospace';
      c.fillStyle = "#fff8e6";
      c.fillText(text, x, subText ? by + 13 : y + 0.5);
      if (subText) {
        c.font = '700 10px "JetBrains Mono", monospace';
        c.fillStyle = "#f4b942";
        c.fillText(subText, x, by + 27);
      }
    } else {
      c.font = '700 11.5px "IBM Plex Sans", system-ui, sans-serif';
      c.fillStyle = "#f4f1e8";
      c.fillText(text, x, y + 0.5);
    }
    c.restore();
  }

  function drawRegionCompass(c, cx, cy, northLabel) {
    c.save();
    c.translate(cx, cy);

    c.fillStyle = "rgba(15, 20, 30, 0.82)";
    c.strokeStyle = "rgba(244, 240, 230, 0.42)";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, 0, 28, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // North red needle
    c.fillStyle = "#e54d42";
    c.beginPath();
    c.moveTo(0, -12);
    c.lineTo(-4, 0);
    c.lineTo(4, 0);
    c.closePath();
    c.fill();

    // South ivory needle
    c.fillStyle = "#e9e4d5";
    c.beginPath();
    c.moveTo(0, 12);
    c.lineTo(-4, 0);
    c.lineTo(4, 0);
    c.closePath();
    c.fill();

    // East / West cross ticks
    c.strokeStyle = "rgba(233, 228, 213, 0.5)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-12, 0);
    c.lineTo(-5, 0);
    c.moveTo(5, 0);
    c.lineTo(12, 0);
    c.stroke();

    c.fillStyle = "#161b26";
    c.beginPath();
    c.arc(0, 0, 2.2, 0, Math.PI * 2);
    c.fill();

    c.font = '700 9px "JetBrains Mono", monospace';
    c.fillStyle = "#f4b942";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(northLabel, 0, -20);
    c.restore();
  }

  function renderRegionMap() {
    const rModal = document.getElementById("region-modal");
    if (!regionCtx || !rModal?.open) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const backingW = Math.round(RM_W * dpr);
    const backingH = Math.round(RM_H * dpr);
    if (regionCanvas.width !== backingW || regionCanvas.height !== backingH) {
      regionCanvas.width = backingW;
      regionCanvas.height = backingH;
    }
    if (state.regionMapDirty || regionMapCacheDpr !== dpr) {
      buildRegionMapCache(dpr);
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tSec = reducedMotion ? 0 : state.time;

    regionCtx.save();
    regionCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    regionCtx.drawImage(regionMapCache, 0, 0, RM_W, RM_H);

    // 1. Subtle animated water shimmer glints on Mirror Lake, Azure River & ponds
    const glints = [
      [304, 474, 16], [398, 488, 20], [452, 514, 14], [362, 528, 18], [286, 510, 12],
      [698, 260, 8], [674, 376, 10], [608, 434, 11],
      [148, 382, 12], [848, 456, 12],
    ];
    for (let i = 0; i < glints.length; i++) {
      const [gx, gy, gw] = glints[i];
      const wave = 0.25 + 0.35 * Math.sin(tSec * 2.1 + i * 1.4);
      const drift = Math.sin(tSec * 1.1 + i) * 3;
      regionCtx.strokeStyle = `rgba(220, 248, 255, ${wave.toFixed(2)})`;
      regionCtx.lineWidth = 1.6;
      regionCtx.lineCap = "round";
      regionCtx.beginPath();
      regionCtx.moveTo(gx - gw / 2 + drift, gy);
      regionCtx.lineTo(gx + gw / 2 + drift, gy);
      regionCtx.stroke();
    }

    // 2. Soft drifting cloud shadows for living atmosphere
    if (!reducedMotion) {
      regionCtx.save();
      regionCtx.fillStyle = "rgba(18, 28, 36, 0.08)";
      for (let i = 0; i < 3; i++) {
        const cx = ((tSec * (9 + i * 3) + i * 360) % (RM_W + 260)) - 130;
        const cy = 115 + i * 165;
        regionCtx.beginPath();
        regionCtx.ellipse(cx, cy, 85 + i * 14, 28 + i * 5, -0.1, 0, Math.PI * 2);
        regionCtx.fill();
      }
      regionCtx.restore();
    }

    // 3. Pulsing location beacon + hover halo around ABIBABU Town
    const pulse = reducedMotion ? 0.5 : (tSec * 0.65) % 1;
    regionCtx.save();
    regionCtx.strokeStyle = `rgba(255, 224, 116, ${((1 - pulse) * 0.82).toFixed(2)})`;
    regionCtx.lineWidth = 2.4;
    regionCtx.beginPath();
    regionCtx.ellipse(
      RM_TOWN.cx,
      RM_TOWN.cy,
      RM_TOWN.w * 0.56 + pulse * 26,
      RM_TOWN.h * 0.58 + pulse * 18,
      0,
      0,
      Math.PI * 2
    );
    regionCtx.stroke();

    if (state.hoverRegionTown) {
      regionCtx.strokeStyle = "#f4b942";
      regionCtx.lineWidth = 2.5;
      regionCtx.shadowColor = "#f4b942";
      regionCtx.shadowBlur = 14;
      regionCtx.beginPath();
      regionCtx.roundRect(RM_TOWN.cx - RM_TOWN.w / 2 - 4, RM_TOWN.cy - RM_TOWN.h / 2 - 4, RM_TOWN.w + 8, RM_TOWN.h + 8, 11);
      regionCtx.stroke();
    }
    regionCtx.restore();

    // Live player dot mapped into miniature ABIBABU Town
    const pbW = PLAY_BOUNDS.maxX - PLAY_BOUNDS.minX || 1;
    const pbH = PLAY_BOUNDS.maxY - PLAY_BOUNDS.minY || 1;
    let relX = (player.px / TILE_SIZE - PLAY_BOUNDS.minX) / pbW;
    let relY = (player.py / TILE_SIZE - PLAY_BOUNDS.minY) / pbH;
    if (activeOrientation === "portrait") {
      // Un-rotate portrait coords back to regional landscape orientation
      const tmp = relX;
      relX = relY;
      relY = 1 - tmp;
    }
    const dotX = RM_TOWN.cx - (RM_TOWN.w - 18) / 2 + relX * (RM_TOWN.w - 18);
    const dotY = RM_TOWN.cy - (RM_TOWN.h - 16) / 2 + relY * (RM_TOWN.h - 16);
    regionCtx.fillStyle = "#ffffff";
    regionCtx.strokeStyle = "#161b26";
    regionCtx.lineWidth = 1.6;
    regionCtx.beginPath();
    regionCtx.arc(dotX, dotY, 3.6, 0, Math.PI * 2);
    regionCtx.fill();
    regionCtx.stroke();

    // 4. Bilingual Cartographic Labels & Compass Rose
    drawRegionLabel(regionCtx, 250, 74, t("region.labels.mountains"));
    drawRegionLabel(regionCtx, 858, 72, t("region.labels.eastPeaks"));
    drawRegionLabel(regionCtx, 804, 214, t("region.labels.northForest"));
    drawRegionLabel(regionCtx, 112, 240, t("region.labels.westWoods"));
    drawRegionLabel(regionCtx, 480, 388, t("region.labels.wheatFields"));
    drawRegionLabel(regionCtx, 744, 372, t("region.labels.river"));
    drawRegionLabel(regionCtx, 382, 520, t("region.labels.lake"));

    // Featured pin badge directly above ABIBABU Town
    drawRegionLabel(regionCtx, RM_TOWN.cx, RM_TOWN.cy - RM_TOWN.h / 2 - 28, t("region.labels.town"), true, t("region.youAreHere"));
    drawRegionCompass(regionCtx, RM_W - 44, RM_H - 44, t("region.compassN") || "N");

    regionCtx.restore();
  }

  function isPointOverRegionTown(clientX, clientY) {
    if (!regionCanvas) return false;
    const rect = regionCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const mx = ((clientX - rect.left) / rect.width) * RM_W;
    const my = ((clientY - rect.top) / rect.height) * RM_H;
    return (
      mx >= RM_TOWN.cx - RM_TOWN.w / 2 - 14 &&
      mx <= RM_TOWN.cx + RM_TOWN.w / 2 + 14 &&
      my >= RM_TOWN.cy - RM_TOWN.h / 2 - 52 &&
      my <= RM_TOWN.cy + RM_TOWN.h / 2 + 14
    );
  }

  function render() {
    // Tile dense golden wheat seamlessly across the full viewport (even on ultra-wide screens!)
    ctx.fillStyle = "#c8962c";
    ctx.fillRect(0, 0, state.viewportW, state.viewportH);
    const wTex = images.tex_wheat;
    if (wTex && wTex.complete && wTex.naturalWidth > 0) {
      const pw = Math.round(wTex.naturalWidth * 0.62 * state.scale);
      const ph = Math.round(wTex.naturalHeight * 0.62 * state.scale);
      const offX = ((-state.camX) % pw + pw) % pw - pw;
      const offY = ((-state.camY) % ph + ph) % ph - ph;
      for (let py = offY; py < state.viewportH; py += ph) {
        for (let px = offX; px < state.viewportW; px += pw) {
          ctx.drawImage(wTex, Math.round(px), Math.round(py), pw, ph);
        }
      }
    }

    if (state.groundDirty) rebuildGroundCache();

    const tilePx = TILE_SIZE * state.scale;

    // Extend left & right asphalt exits seamlessly beyond map bounds on ultra-wide screens
    for (const ey of ROADS.exitRows || []) {
      const shY = Math.round((ey - 1) * tilePx - state.camY);
      const shH = Math.round(4 * tilePx);
      const rdY = Math.round(ey * tilePx - state.camY);
      const rdH = Math.round(2 * tilePx);

      fillTexturedRect(ctx, images.tex_shoulder, 0, shY, state.viewportW, shH, 0, 0.72 * state.scale);
      fillTexturedRect(ctx, images.tex_asphalt, 0, rdY, state.viewportW, rdH, 0, 0.75 * state.scale);

      ctx.save();
      for (const edgeY of [rdY, rdY + rdH]) {
        ctx.strokeStyle = "rgba(182, 168, 134, 0.58)";
        ctx.lineWidth = Math.max(2, 3 * state.scale);
        ctx.beginPath();
        ctx.moveTo(0, edgeY);
        ctx.lineTo(state.viewportW, edgeY);
        ctx.stroke();
      }
      const dashStep = 38 * state.scale;
      const dashW = 18 * state.scale;
      const dashH = Math.max(2, 2.5 * state.scale);
      const offDash = ((-state.camX) % dashStep + dashStep) % dashStep - dashStep;
      ctx.fillStyle = "rgba(242, 240, 234, 0.68)";
      for (let px = offDash; px < state.viewportW; px += dashStep) {
        ctx.fillRect(px, rdY + rdH / 2 - dashH / 2, dashW, dashH);
      }
      ctx.restore();
    }

    // Extend top & bottom asphalt exits seamlessly beyond map bounds on tall mobile screens
    for (const ex of ROADS.exitCols || []) {
      const shX = Math.round((ex - 1) * tilePx - state.camX);
      const shW = Math.round(4 * tilePx);
      const rdX = Math.round(ex * tilePx - state.camX);
      const rdW = Math.round(2 * tilePx);

      fillTexturedRect(ctx, images.tex_shoulder, shX, 0, shW, state.viewportH, 0, 0.72 * state.scale);
      fillTexturedRect(ctx, images.tex_asphalt, rdX, 0, rdW, state.viewportH, 0, 0.75 * state.scale);

      ctx.save();
      for (const edgeX of [rdX, rdX + rdW]) {
        ctx.strokeStyle = "rgba(182, 168, 134, 0.58)";
        ctx.lineWidth = Math.max(2, 3 * state.scale);
        ctx.beginPath();
        ctx.moveTo(edgeX, 0);
        ctx.lineTo(edgeX, state.viewportH);
        ctx.stroke();
      }
      const dashStep = 38 * state.scale;
      const dashW = Math.max(2, 2.5 * state.scale);
      const dashH = 18 * state.scale;
      const offDash = ((-state.camY) % dashStep + dashStep) % dashStep - dashStep;
      ctx.fillStyle = "rgba(242, 240, 234, 0.68)";
      for (let py = offDash; py < state.viewportH; py += dashStep) {
        ctx.fillRect(rdX + rdW / 2 - dashW / 2, py, dashW, dashH);
      }
      ctx.restore();
    }

    // 1. City road ring, rural roadside shoulder, left/right combine exits & dense golden wheat
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      groundCache,
      0,
      0,
      groundCache.width,
      groundCache.height,
      Math.round(-state.camX),
      Math.round(-state.camY),
      Math.round(groundCache.width * state.scale),
      Math.round(groundCache.height * state.scale)
    );
    ctx.restore();

    drawClickTarget(tilePx);

    // 2. Clean 2.5D Depth-Sorted Layer: 7 Buildings + Park Props + Player + Sam, Dek, Nik
    const drawables = [
      ...BUILDINGS.map((b) => ({ kind: "building", sortY: (b.y + b.h) * TILE_SIZE - 4, item: b })),
      ...PROPS.map((p) => ({ kind: "prop", sortY: (p.y + 0.95) * TILE_SIZE, item: p })),
      { kind: "player", sortY: player.py + TILE_SIZE, item: player },
      ...npcs.map((n) => ({ kind: "npc", sortY: n.py + TILE_SIZE, item: n })),
    ].sort((a, b) => a.sortY - b.sortY);

    for (const entry of drawables) {
      if (entry.kind === "building") drawBuilding(entry.item, tilePx);
      else if (entry.kind === "prop") {
        const p = entry.item;
        const im = p.kind === "tree" ? images.prop_tree : images.prop_bench;
        if (im && im.complete && im.naturalWidth > 0) {
          const scaleMul = p.kind === "tree" ? 1.48 : 0.95;
          const dw = Math.round(tilePx * scaleMul);
          const dh = Math.round(dw * (im.naturalHeight / im.naturalWidth));
          const dx = Math.round((p.x + 0.5) * tilePx - dw / 2 - state.camX);
          const dy = Math.round((p.y + 0.96) * tilePx - dh - state.camY);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(im, dx, dy, dw, dh);
          ctx.restore();
        }
      } else if (entry.kind === "player") drawCharacter(entry.item, tilePx);
      else {
        const npcName = t(`npcs.${entry.item.id}.name`) || entry.item.id;
        drawCharacter(entry.item, tilePx, npcName, entry.item.accent);
      }
    }

    drawNearbyNpcPrompt(tilePx);
    renderMinimap();
    renderRegionMap();
  }

  /* ------------------------------------------------------------------------
     Mouse & Touch Pointer Handling
     ------------------------------------------------------------------------ */

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const wx = (clientX - rect.left + state.camX) / state.scale;
    const wy = (clientY - rect.top + state.camY) / state.scale;
    return { wx, wy, tx: Math.floor(wx / TILE_SIZE), ty: Math.floor(wy / TILE_SIZE) };
  }

  function findNpcAtWorldPoint(wx, wy) {
    for (const npc of npcs) {
      if (wx >= npc.px - 4 && wx <= npc.px + TILE_SIZE + 4 && wy >= npc.py - 14 && wy <= npc.py + TILE_SIZE + 4) {
        return npc;
      }
    }
    return null;
  }

  function findBuildingAtWorldPoint(wx, wy) {
    for (const b of BUILDINGS) {
      const r = getBuildingVisualRect(b);
      if (wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.bottomY + 6) return b;
    }
    return null;
  }

  const PAN_THRESHOLD_TOUCH = 8;
  const PAN_THRESHOLD_MOUSE = 8;

  const panState = {
    activePointers: new Set(),
    pointerId: null,
    pointerType: "",
    lastPointerType: "",
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    vx: 0,
    vy: 0,
    didPan: false,
    stoppedInertia: false,
    suppressClickUntil: 0,
  };

  function handleCanvasTap(clientX, clientY, fromTouch = false) {
    if (state.activeDialogue) {
      advanceDialogue();
      return;
    }
    if (isOverlayOpen()) return;

    const { wx, wy, tx, ty } = screenToWorld(clientX, clientY);
    const clickedNpc = findNpcAtWorldPoint(wx, wy);
    if (clickedNpc) {
      openNpcDialogue(clickedNpc);
      return;
    }

    const clickedBuilding = findBuildingAtWorldPoint(wx, wy);
    if (clickedBuilding) {
      openBuildingModal(clickedBuilding.id);
      return;
    }

    const startX = player.moving ? player.toX : player.tx;
    const startY = player.moving ? player.toY : player.ty;
    const path = computePath(startX, startY, tx, ty);
    if (path.length > 0) {
      if (fromTouch || activeOrientation === "portrait") {
        state.cameraFree = true;
        state.camVelX = 0;
        state.camVelY = 0;
      }
      cancelAutoWalk();
      player.path = path;
      state.clickTarget = { x: tx, y: ty };
    }
  }

  function finishPanPointer(e, isCancel) {
    panState.activePointers.delete(e.pointerId);
    if (panState.pointerId !== e.pointerId) return;

    const wasPanning = state.isPanning;
    const didPan = panState.didPan;
    const stoppedInertia = panState.stoppedInertia;
    const now = performance.now();

    if (wasPanning) {
      try {
        if (canvas.hasPointerCapture?.(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch (_) {}
    }

    state.isPanning = false;
    canvas.classList.remove("is-panning");

    const shouldCoast =
      !isCancel &&
      wasPanning &&
      now - panState.lastTime < 90 &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const speed = Math.hypot(panState.vx, panState.vy);
    if (shouldCoast && speed > 45) {
      const maxSpeed = 2400;
      const factor = speed > maxSpeed ? maxSpeed / speed : 1;
      state.camVelX = panState.vx * factor;
      state.camVelY = panState.vy * factor;
    } else {
      state.camVelX = 0;
      state.camVelY = 0;
    }

    panState.pointerId = null;
    panState.pointerType = "";
    panState.didPan = false;
    panState.stoppedInertia = false;
    panState.vx = 0;
    panState.vy = 0;

    if (!isCancel && (didPan || stoppedInertia)) {
      panState.suppressClickUntil = now + 450;
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (isOverlayOpen()) return;

    if (e.isPrimary && panState.pointerId === null) {
      panState.activePointers.clear();
    }
    panState.activePointers.add(e.pointerId);
    panState.lastPointerType = e.pointerType;

    if (panState.activePointers.size > 1) {
      if (state.isPanning && panState.pointerId !== null) {
        try {
          if (canvas.hasPointerCapture?.(panState.pointerId)) {
            canvas.releasePointerCapture(panState.pointerId);
          }
        } catch (_) {}
      }
      state.isPanning = false;
      state.camVelX = 0;
      state.camVelY = 0;
      panState.pointerId = null;
      panState.pointerType = "";
      panState.didPan = false;
      panState.stoppedInertia = false;
      panState.vx = 0;
      panState.vy = 0;
      canvas.classList.remove("is-panning");
      panState.suppressClickUntil = performance.now() + 450;
      return;
    }

    const wasCoastingFast = Math.hypot(state.camVelX, state.camVelY) > 120;
    state.camVelX = 0;
    state.camVelY = 0;

    panState.pointerId = e.pointerId;
    panState.pointerType = e.pointerType;
    panState.startX = e.clientX;
    panState.startY = e.clientY;
    panState.lastX = e.clientX;
    panState.lastY = e.clientY;
    panState.lastTime = performance.now();
    panState.vx = 0;
    panState.vy = 0;
    panState.didPan = false;
    panState.stoppedInertia = wasCoastingFast;
  });

  canvas.addEventListener("pointermove", (e) => {
    if (panState.pointerId === e.pointerId) {
      if (isOverlayOpen()) {
        finishPanPointer(e, true);
        return;
      }

      const now = performance.now();
      const totalDist = Math.hypot(e.clientX - panState.startX, e.clientY - panState.startY);
      const threshold = panState.pointerType === "mouse" ? PAN_THRESHOLD_MOUSE : PAN_THRESHOLD_TOUCH;

      if (!state.isPanning && totalDist >= threshold) {
        state.isPanning = true;
        panState.didPan = true;
        panState.stoppedInertia = false;
        state.cameraFree = true;
        state.hoverBuilding = null;
        state.hoverNpc = null;
        canvas.classList.remove("is-pointer");
        canvas.classList.add("is-panning");
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (_) {}
      }

      if (state.isPanning) {
        const dx = e.clientX - panState.lastX;
        const dy = e.clientY - panState.lastY;
        if (dx === 0 && dy === 0) return;

        const clamped = clampCamera(state.camX - dx, state.camY - dy);
        state.camX = clamped.x;
        state.camY = clamped.y;

        const dtMs = Math.max(4, now - panState.lastTime);
        const instVx = (-dx / dtMs) * 1000;
        const instVy = (-dy / dtMs) * 1000;
        panState.vx = panState.vx * 0.45 + instVx * 0.55;
        panState.vy = panState.vy * 0.45 + instVy * 0.55;

        panState.lastX = e.clientX;
        panState.lastY = e.clientY;
        panState.lastTime = now;
        return;
      }
    }

    if (isOverlayOpen() || e.pointerType === "touch") return;
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    state.hoverNpc = findNpcAtWorldPoint(wx, wy);
    state.hoverBuilding = state.hoverNpc ? null : findBuildingAtWorldPoint(wx, wy);
    canvas.classList.toggle("is-pointer", Boolean(state.hoverBuilding || state.hoverNpc));
  });

  window.addEventListener("pointerup", (e) => finishPanPointer(e, false));
  window.addEventListener("pointercancel", (e) => finishPanPointer(e, true));
  canvas.addEventListener("lostpointercapture", (e) => {
    if (panState.pointerId === e.pointerId && state.isPanning) {
      finishPanPointer(e, true);
    }
  });

  canvas.addEventListener("pointerleave", () => {
    state.hoverBuilding = null;
    state.hoverNpc = null;
    canvas.classList.remove("is-pointer");
  });

  canvas.addEventListener("click", (e) => {
    if (performance.now() < panState.suppressClickUntil) {
      panState.suppressClickUntil = 0;
      return;
    }
    const fromTouch = panState.lastPointerType === "touch" || panState.lastPointerType === "pen";
    handleCanvasTap(e.clientX, e.clientY, fromTouch);
  });

  /* ------------------------------------------------------------------------
     Keyboard, Touch & UI Controls
     ------------------------------------------------------------------------ */

  window.addEventListener("keydown", (e) => {
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "OPTION" || e.target?.closest?.("select")) {
      return;
    }

    const lbOpen = document.getElementById("screen-lightbox")?.open;
    if (lbOpen && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      stepLightboxScreen(e.key === "ArrowRight" ? 1 : -1);
      return;
    }

    if (e.key === "Escape" && state.activeDialogue) {
      e.preventDefault();
      closeDialogue();
      return;
    }

    if (e.code === "Space" || e.code === "Enter" || e.code === "KeyE") {
      if (state.activeDialogue) {
        e.preventDefault();
        advanceDialogue();
        return;
      }
      if (!isOverlayOpen()) {
        e.preventDefault();
        triggerInteract();
        return;
      }
    }

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)) {
      if (!isOverlayOpen()) {
        e.preventDefault();
        keysHeld.add(e.code);
      }
    }
  });

  window.addEventListener("keyup", (e) => keysHeld.delete(e.code));
  window.addEventListener("blur", () => {
    keysHeld.clear();
    joystick.reset?.();
    panState.activePointers.clear();
    panState.pointerId = null;
    panState.pointerType = "";
    panState.didPan = false;
    panState.stoppedInertia = false;
    state.isPanning = false;
    canvas.classList.remove("is-panning");
  });

  function setupTouchControls() {
    const pad = document.getElementById("touch-joystick");
    const knob = document.getElementById("touch-joystick-knob");
    if (!pad || !knob) return;

    const MAX_RADIUS = 32;
    const DEADZONE = 10;
    let activePointerId = null;
    let centerX = 0;
    let centerY = 0;

    const resetJoystick = () => {
      if (activePointerId !== null) {
        try {
          if (pad.hasPointerCapture?.(activePointerId)) {
            pad.releasePointerCapture(activePointerId);
          }
        } catch (_) {}
      }
      activePointerId = null;
      joystick.primary = null;
      joystick.secondary = null;
      joystick.isDiagonal = false;
      pad.classList.remove("is-active");
      pad.removeAttribute("data-active-dirs");
      knob.style.transform = "translate3d(0px, 0px, 0px)";
    };

    joystick.reset = resetJoystick;

    const updateFromPoint = (clientX, clientY) => {
      const dx = clientX - centerX;
      const dy = clientY - centerY;
      const dist = Math.hypot(dx, dy);

      const clampedDist = Math.min(dist, MAX_RADIUS);
      const scale = dist > 0 ? clampedDist / dist : 0;
      const kx = dx * scale;
      const ky = dy * scale;
      knob.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0px)`;

      if (dist < DEADZONE) {
        joystick.primary = null;
        joystick.secondary = null;
        joystick.isDiagonal = false;
        pad.removeAttribute("data-active-dirs");
        return;
      }

      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      const horiz = dx >= 0 ? "right" : "left";
      const vert = dy >= 0 ? "down" : "up";
      const major = Math.max(absX, absY);
      const minor = Math.min(absX, absY);
      const minorRatio = major > 0 ? minor / major : 0;

      joystick.primary = absX >= absY ? horiz : vert;
      joystick.secondary = minorRatio > 0.25 ? (absX >= absY ? vert : horiz) : null;
      joystick.isDiagonal = minorRatio > 0.55;

      const activeDirs =
        joystick.isDiagonal && joystick.secondary
          ? `${joystick.primary} ${joystick.secondary}`
          : joystick.primary;
      pad.setAttribute("data-active-dirs", activeDirs);
    };

    pad.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (isOverlayOpen()) return;
      e.preventDefault();
      e.stopPropagation();

      if (activePointerId !== null) return;
      activePointerId = e.pointerId;

      const rect = pad.getBoundingClientRect();
      centerX = rect.left + rect.width / 2;
      centerY = rect.top + rect.height / 2;

      pad.classList.add("is-active");
      try {
        pad.setPointerCapture(e.pointerId);
      } catch (_) {}

      updateFromPoint(e.clientX, e.clientY);
    });

    pad.addEventListener("pointermove", (e) => {
      if (e.pointerId !== activePointerId) return;
      e.preventDefault();
      e.stopPropagation();
      if (isOverlayOpen()) {
        resetJoystick();
        return;
      }
      updateFromPoint(e.clientX, e.clientY);
    });

    const onEnd = (e) => {
      if (e.pointerId !== activePointerId) return;
      e.preventDefault();
      e.stopPropagation();
      resetJoystick();
    };

    pad.addEventListener("pointerup", onEnd);
    pad.addEventListener("pointercancel", onEnd);
    pad.addEventListener("lostpointercapture", (e) => {
      if (e.pointerId === activePointerId) resetJoystick();
    });
  }

  function setupUiControls() {
    document.querySelectorAll("[data-lang-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const next = state.lang === "uk" ? "en" : "uk";
        applyLanguage(next, true);
      });
    });

    const moveSelect = document.getElementById("move-to-select");
    moveSelect?.addEventListener("change", () => {
      const buildingId = moveSelect.value;
      if (!buildingId) return;
      moveSelect.blur();
      walkToAndEnterBuilding(buildingId);
    });

    const soundBtn = document.getElementById("sound-toggle");
    const soundIcon = document.getElementById("sound-icon");
    soundBtn?.addEventListener("click", () => {
      state.soundEnabled = !state.soundEnabled;
      soundBtn.setAttribute("aria-pressed", String(state.soundEnabled));
      if (soundIcon) soundIcon.textContent = state.soundEnabled ? "🔊" : "🔇";
      if (state.soundEnabled) sfxTalk();
      announce(t(state.soundEnabled ? "a11y.soundOn" : "a11y.soundOff"));
    });

    const helpModal = document.getElementById("help-modal");
    attachDialogFallbacks(helpModal);
    helpModal?.addEventListener("close", () => {
      try {
        window.sessionStorage.setItem("abibabu-welcomed", "1");
      } catch (_) {}
    });
    document.getElementById("help-toggle")?.addEventListener("click", () => {
      closeDialogue();
      cancelAutoWalk();
      if (helpModal && !helpModal.open) {
        helpModal.removeAttribute("data-closing");
        helpModal.showModal();
        helpModal.scrollTop = 0;
        if (window.matchMedia("(pointer: fine)").matches) {
          document.getElementById("help-close")?.focus({ preventScroll: true });
        } else {
          helpModal.focus({ preventScroll: true });
        }
      }
    });
    document.getElementById("help-close")?.addEventListener("click", () => closeModalSmooth(helpModal));

    const regionModal = document.getElementById("region-modal");
    attachDialogFallbacks(regionModal);
    const openRegionModal = () => {
      closeDialogue();
      cancelAutoWalk();
      keysHeld.clear();
      state.camVelX = 0;
      state.camVelY = 0;
      player.path = [];
      state.clickTarget = null;
      sfxTalk();
      if (regionModal && !regionModal.open) {
        regionModal.removeAttribute("data-closing");
        regionModal.showModal();
        regionModal.scrollTop = 0;
        renderRegionMap();
      }
    };
    document.getElementById("minimap-trigger")?.addEventListener("click", openRegionModal);
    document.getElementById("touch-map")?.addEventListener("click", openRegionModal);
    document.getElementById("region-close")?.addEventListener("click", () => closeModalSmooth(regionModal));
    document.getElementById("region-return")?.addEventListener("click", () => closeModalSmooth(regionModal));

    if (regionCanvas) {
      regionCanvas.addEventListener("pointermove", (e) => {
        state.hoverRegionTown = isPointOverRegionTown(e.clientX, e.clientY);
        regionCanvas.classList.toggle("is-pointer", state.hoverRegionTown);
      });
      regionCanvas.addEventListener("pointerleave", () => {
        state.hoverRegionTown = false;
        regionCanvas.classList.remove("is-pointer");
      });
      regionCanvas.addEventListener("click", (e) => {
        if (isPointOverRegionTown(e.clientX, e.clientY)) {
          closeModalSmooth(regionModal);
        }
      });
    }

    const buildingModal = document.getElementById("building-modal");
    attachDialogFallbacks(buildingModal);
    buildingModal?.addEventListener("close", () => syncUrlHash(""));
    document.getElementById("modal-close")?.addEventListener("click", () => closeModalSmooth(buildingModal));
    document.getElementById("modal-footer-cta")?.addEventListener("click", () => {
      sfxTalk();
      openContactInquiryFromModal();
    });

    const lightboxModal = document.getElementById("screen-lightbox");
    attachDialogFallbacks(lightboxModal);
    document.getElementById("lightbox-close")?.addEventListener("click", () => closeModalSmooth(lightboxModal));
    document.getElementById("lightbox-prev")?.addEventListener("click", () => stepLightboxScreen(-1));
    document.getElementById("lightbox-next")?.addEventListener("click", () => stepLightboxScreen(1));

    const onLightboxSelectIdx = (e) => {
      const btn = e.target.closest("[data-lb-screen-idx]");
      if (!btn) return;
      const nextIdx = Number(btn.getAttribute("data-lb-screen-idx"));
      if (Number.isNaN(nextIdx) || nextIdx === state.activeScreenIndex) return;
      state.activeScreenIndex = nextIdx;
      sfxTalk();
      renderScreenLightbox(true);
      if (state.activeBuildingId) {
        const data = t(`buildings.${state.activeBuildingId}`);
        if (data?.projects) renderActiveCaseStudy(data, false);
      }
    };
    document.getElementById("lightbox-tabs")?.addEventListener("click", onLightboxSelectIdx);
    document.getElementById("lightbox-thumbs")?.addEventListener("click", onLightboxSelectIdx);

    let lbTouchStartX = null;
    const lbStage = document.getElementById("lightbox-stage");
    lbStage?.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") lbTouchStartX = e.clientX;
    });
    lbStage?.addEventListener("pointerup", (e) => {
      if (e.pointerType === "touch" && lbTouchStartX !== null) {
        const dx = e.clientX - lbTouchStartX;
        lbTouchStartX = null;
        if (Math.abs(dx) > 40) stepLightboxScreen(dx < 0 ? 1 : -1);
      }
    });

    const caseTabsEl = document.getElementById("modal-case-tabs");
    caseTabsEl?.addEventListener("click", (e) => {
      const tabBtn = e.target.closest("[data-case-idx]");
      if (!tabBtn || !state.activeBuildingId) return;
      const nextIdx = Number(tabBtn.getAttribute("data-case-idx"));
      if (Number.isNaN(nextIdx) || nextIdx === state.activeProjectIndex) return;
      state.activeProjectIndex = nextIdx;
      state.activeScreenIndex = 0;
      sfxTalk();
      const data = t(`buildings.${state.activeBuildingId}`);
      if (data) renderActiveCaseStudy(data, true);
    });

    caseTabsEl?.addEventListener("keydown", (e) => {
      if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key) || !state.activeBuildingId) return;
      const data = t(`buildings.${state.activeBuildingId}`);
      const len = data?.projects?.length || 0;
      if (len < 2) return;
      e.preventDefault();
      let nextIdx = state.activeProjectIndex;
      if (e.key === "ArrowRight") nextIdx = (nextIdx + 1) % len;
      else if (e.key === "ArrowLeft") nextIdx = (nextIdx - 1 + len) % len;
      else if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = len - 1;
      state.activeProjectIndex = nextIdx;
      state.activeScreenIndex = 0;
      sfxTalk();
      renderActiveCaseStudy(data, true);
      caseTabsEl.querySelector(`[data-case-idx="${nextIdx}"]`)?.focus();
    });

    const caseDetailEl = document.getElementById("modal-case-detail");
    caseDetailEl?.addEventListener("click", (e) => {
      const screenBtn = e.target.closest("[data-screen-idx]");
      if (screenBtn && state.activeBuildingId) {
        const sIdx = Number(screenBtn.getAttribute("data-screen-idx"));
        if (!Number.isNaN(sIdx) && sIdx !== state.activeScreenIndex) {
          state.activeScreenIndex = sIdx;
          sfxTalk();
          const data = t(`buildings.${state.activeBuildingId}`);
          if (data) renderActiveCaseStudy(data, false);
        }
        return;
      }

      const actionBtn = e.target.closest("[data-action]");
      if (!actionBtn || !state.activeBuildingId) return;
      const action = actionBtn.getAttribute("data-action");
      if (action === "zoom-screen") {
        sfxTalk();
        openScreenLightbox(state.activeScreenIndex);
      } else if (action === "prev-screen" || action === "next-screen") {
        const screens = getActiveProjectScreens();
        if (screens.length > 1) {
          const delta = action === "next-screen" ? 1 : -1;
          state.activeScreenIndex = (state.activeScreenIndex + delta + screens.length) % screens.length;
          sfxTalk();
          const data = t(`buildings.${state.activeBuildingId}`);
          if (data) renderActiveCaseStudy(data, false);
        }
      }
    });

    document.getElementById("modal-walk-here")?.addEventListener("click", () => {
      if (state.activeBuildingId) teleportPlayerToBuildingFront(state.activeBuildingId);
      closeModalSmooth(buildingModal);
    });

    const stepBuilding = (delta) => {
      const idx = BUILDINGS.findIndex((b) => b.id === state.activeBuildingId);
      const next = BUILDINGS[(idx + delta + BUILDINGS.length) % BUILDINGS.length];
      populateBuildingModal(next.id);
      if (buildingModal) buildingModal.scrollTop = 0;
    };
    document.getElementById("modal-prev")?.addEventListener("click", () => stepBuilding(-1));
    document.getElementById("modal-next")?.addEventListener("click", () => stepBuilding(1));

    const welcomeModal = document.getElementById("welcome-modal");
    attachDialogFallbacks(welcomeModal);
    welcomeModal?.addEventListener("close", () => {
      try {
        window.sessionStorage.setItem("abibabu-welcomed", "1");
      } catch (_) {}
    });

    const showWelcomeDialog = (modal) => {
      if (!modal || modal.open) return;
      modal.removeAttribute("data-closing");
      modal.showModal();
      modal.scrollTop = 0;
      if (window.matchMedia("(pointer: fine)").matches) {
        document.getElementById("welcome-enter-btn")?.focus({ preventScroll: true });
      }
      modal.scrollTop = 0;
      window.requestAnimationFrame(() => {
        modal.scrollTop = 0;
      });
    };

    const openWelcomeModal = () => {
      closeDialogue();
      cancelAutoWalk();
      keysHeld.clear();
      player.path = [];
      state.clickTarget = null;
      showWelcomeDialog(welcomeModal);
    };

    document.getElementById("brand-trigger")?.addEventListener("click", () => {
      sfxTalk();
      openWelcomeModal();
    });

    document.getElementById("welcome-enter-btn")?.addEventListener("click", () => {
      sfxTalk();
      closeModalSmooth(welcomeModal);
    });

    document.getElementById("welcome-contact-btn")?.addEventListener("click", () => {
      teleportPlayerToBuildingFront("contact");
      snapCameraToPlayer();
      openBuildingModal("contact");
    });

    welcomeModal?.addEventListener("click", (e) => {
      const bBtn = e.target.closest("[data-welcome-building]");
      if (!bBtn) return;
      const bId = bBtn.getAttribute("data-welcome-building");
      if (!bId) return;
      teleportPlayerToBuildingFront(bId);
      snapCameraToPlayer();
      openBuildingModal(bId, 0);
    });

    document.getElementById("dialogue-next")?.addEventListener("click", advanceDialogue);
    document.getElementById("dialogue-close")?.addEventListener("click", closeDialogue);

    const contactForm = document.getElementById("contact-form");
    const contactFeedback = document.getElementById("contact-feedback");
    contactForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!contactForm.checkValidity()) {
        contactFeedback.textContent = t("contact.invalid");
        contactForm.querySelector(":invalid")?.focus();
        return;
      }
      const name = contactForm.elements.name.value.trim();
      const email = contactForm.elements.email.value.trim();
      const msg = contactForm.elements.message.value.trim();
      const body = `From: ${name} (${email})\n\n${msg}`;
      const subject = `ABIBABU Inquiry from ${name}`;
      window.location.href = `mailto:hello@abibabu.dev?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      contactFeedback.textContent = t("contact.sent");
    });

    document.getElementById("copy-contact-btn")?.addEventListener("click", async () => {
      const text = "ABIBABU R&D\nEmail: hello@abibabu.dev\nTelegram: @abibabu_rd\nGitHub: https://github.com/abibabu-rd";
      try {
        await navigator.clipboard.writeText(text);
        contactFeedback.textContent = t("contact.copied");
      } catch (_) {
        contactFeedback.textContent = t("contact.copyError");
      }
    });
  }

  /* ------------------------------------------------------------------------
     Main Loop
     ------------------------------------------------------------------------ */

  let lastTs = 0;

  function frame(ts) {
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts;
    state.time += dt;

    updatePlayer(dt);
    updateNpcs(dt);
    updateBuildingOpacity(dt);
    updateDialogueTypewriter(dt);
    updateCamera(dt);
    render();

    window.requestAnimationFrame(frame);
  }

  function init() {
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("orientationchange", resizeCanvas);
    applyLanguage(detectInitialLang(), false);
    setupTouchControls();
    setupUiControls();

    snapCameraToPlayer();
    applyUrlHashRoute(false);
    window.addEventListener("hashchange", () => applyUrlHashRoute(true));

    let alreadyWelcomed = false;
    try {
      alreadyWelcomed = window.sessionStorage.getItem("abibabu-welcomed") === "1";
    } catch (_) {}
    const bModal = document.getElementById("building-modal");
    const hModal = document.getElementById("help-modal");
    if (!alreadyWelcomed && !bModal?.open && hModal && !hModal.open) {
      hModal.removeAttribute("data-closing");
      hModal.showModal();
      hModal.scrollTop = 0;
      if (window.matchMedia("(pointer: fine)").matches) {
        document.getElementById("help-close")?.focus({ preventScroll: true });
      } else {
        hModal.focus({ preventScroll: true });
      }
    } else {
      canvas.focus({ preventScroll: true });
    }
    window.requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
