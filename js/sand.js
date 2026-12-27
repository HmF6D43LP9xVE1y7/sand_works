/* This sand simulation was created with AI. */



(() => {
  function initSand() {
    const scroller = document.querySelector(".container"),
      crossing = document.querySelector(".crossing_lines"),
      whiteSecs = [...document.querySelectorAll(".gridContainer:not(.crossing_lines)")],
      firstWhite = crossing?.nextElementSibling || whiteSecs[0];
    if (!scroller || !crossing || !firstWhite) return;

    crossing.style.position = "relative";

    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let isWhite = false, spacerTop = 0, spacerBot = 0, downStart = 0, downEnd = 0, upStart = 0, upEnd = 0, lastScroll = 0;

    const setWorld = (white, snap = false) => {
      if (isWhite === white) return;
      isWhite = white;
      document.body.style.backgroundColor = white ? "var(--white)" : "var(--black)";
      crossing.style.visibility = white ? "hidden" : "visible";
      crossing.style.pointerEvents = white ? "none" : "auto";
      whiteSecs.forEach(s => (s.style.visibility = white ? "visible" : "hidden"));
      if (snap && crossing.offsetHeight) {
        scroller.scrollTop = lastScroll = white ? spacerTop : Math.max(0, spacerBot - window.innerHeight);
      }
    };

    const syncGeometry = () => {
      const vh = window.innerHeight;
      if (!crossing.offsetHeight) {
        spacerTop = spacerBot = downStart = downEnd = upStart = upEnd = 0;
        return;
      }
      const gap = parseFloat(getComputedStyle(firstWhite).marginTop) || 0, runway = vh * 1.2;
      spacerBot = firstWhite.offsetTop;
      spacerTop = Math.max(0, spacerBot - gap);
      downStart = Math.max(0, spacerBot - vh);
      downEnd = downStart + runway;
      upStart = Math.max(1, spacerTop);
      upEnd = Math.max(0, upStart - runway);
    };

    if (reduced?.matches) {
      const sync = () => { syncGeometry(); setWorld(!crossing.offsetHeight || scroller.scrollTop >= downStart); };
      scroller.addEventListener("scroll", sync, { passive: true });
      window.addEventListener("resize", sync);
      return sync();
    }

    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d", { alpha: true }),
      palette = [""],
      buckets = Array.from({ length: 17 }, () => []),
      unit = 10;

    Object.assign(canvas.style, {
      position: "fixed", left: 0, width: "100vw", maxWidth: "none", margin: 0, padding: 0, border: 0, pointerEvents: "none", zIndex: 998, imageRendering: "pixelated"
    });
    document.body.appendChild(canvas);

    for (let i = 0; i < 8; i++) palette.push(`rgb(${236 + i * 2},${236 + i * 2},${236 + i * 2})`);
    for (let i = 0; i < 8; i++) palette.push(`rgb(${4 + i * 2},${4 + i * 2},${4 + i * 2})`);

    let cols = 88, rows = 0, visRows = 0, total = 0, visCells = 0, maxVel = 12, accel = 0.12,
      color, vel, moved, dirty, order, duneW, crackT,
      frame = 0, raf = 0, stage = "idle", drain = 0, targetWhite = false, queued = 0, lastCols = 0;

    const move = (from, to, c, v) => {
      color[from] = vel[from] = 0; dirty[from] = 1;
      color[to] = c; vel[to] = v; moved[to] = frame; dirty[to] = 1;
    };

    function buildProfiles() {
      duneW = new Float32Array(cols);
      crackT = new Float32Array(cols);
      const p1 = Math.random() * 6.28, p2 = Math.random() * 6.28, c1 = Math.random() * 6.28, c2 = Math.random() * 6.28;
      for (let x = 0; x < cols; x++) {
        const nx = x / cols;
        duneW[x] = Math.max(0.2, 0.75 + Math.sin(nx * 7.85 + p1) * 0.45 + Math.cos(nx * 18.85 + p2) * 0.25 + (Math.random() - 0.5) * 0.15);
        crackT[x] = Math.min(0.65, (Math.sin(nx * 12.56 + c1) + 1) * 0.2 + (Math.cos(nx * 28.27 + c2) + 1) * 0.13 + Math.random() * 0.12);
      }
    }

    function updateMetrics() {
      syncGeometry();
      visRows = Math.ceil(window.innerHeight / (window.innerWidth / cols));
      visCells = cols * visRows;
      const hVw = (rows / cols) * 100;
      canvas.style.height = `${hVw}vw`;
      canvas.style.top = `calc(100vh - ${hVw}vw)`;
    }

    function resize() {
      const vw = window.innerWidth, maxH = Math.max(window.innerHeight, window.screen?.height || 0);
      lastCols = cols = vw < 768 ? 32 : 88;
      rows = Math.ceil(maxH / (vw / cols)) + 8;
      total = cols * rows;

      canvas.width = cols * unit;
      canvas.height = rows * unit;
      ctx.imageSmoothingEnabled = false;
      updateMetrics();

      maxVel = Math.max(6, Math.round(visRows * 0.14));
      accel = Math.max(0.1, visRows * 0.0015);
      color = new Uint8Array(total);
      vel = new Float32Array(total);
      moved = new Uint16Array(total);
      dirty = new Uint8Array(total);
      order = Uint16Array.from({ length: cols }, (_, i) => i);

      queued = drain = 0;
      stage = "idle";
      buildProfiles();

      const st = lastScroll = scroller.scrollTop;
      setWorld(targetWhite = !crossing.offsetHeight || st >= (downStart + downEnd) * 0.5, false);
    }

    const wake = () => { if (!raf) raf = requestAnimationFrame(loop); };

    function pour(whiteShade, burst) {
      if (queued <= 0) return false;
      let spawned = false;
      const topVis = Math.max(0, rows - visRows);
      for (let o = 0; o < burst && queued > 0; o++) {
        for (let i = cols - 1; i > 0; i--) {
          const j = (Math.random() * (i + 1)) | 0;
          [order[i], order[j]] = [order[j], order[i]];
        }
        for (let i = 0; i < cols && queued > 0; i++) {
          const x = order[i],
            y = Math.max(0, topVis - 1 - ((Math.random() * (Math.round(duneW[x] * 6) + 1)) | 0)),
            idx = y * cols + x;
          if (!color[idx] && Math.random() < duneW[x]) {
            color[idx] = (whiteShade ? 1 : 9) + ((Math.random() * 8) | 0);
            vel[idx] = 2 + Math.random() * 4;
            dirty[idx] = 1;
            queued--;
            spawned = true;
          }
        }
      }
      return spawned;
    }

    function isCovered() {
      let filled = 0;
      for (let i = Math.max(0, rows - visRows) * cols; i < total; i++) if (color[i]) filled++;
      return filled >= visCells * 0.99;
    }

    function onScroll() {
      if (!crossing.offsetHeight) return setWorld(true);
      syncGeometry();
      const st = scroller.scrollTop, delta = st - lastScroll;
      lastScroll = st;
      if (!delta) return;

      const full = visCells * 1.25, down = delta > 0;
      if (!isWhite && down) {
        if (st < downStart) return;
        const span = Math.max(1, downEnd - downStart), prog = Math.max(0, Math.min(1, (st - downStart) / span));
        if (stage !== "filling" && !targetWhite) buildProfiles();
        stage = "filling";
        if (prog < 0.5) { targetWhite = false; drain = 0; queued += (delta / (span * 0.5)) * full; }
        else { targetWhite = true; drain = Math.min(1, Math.max(0.15, (prog - 0.5) / 0.35)); queued = Math.max(queued, visCells * 0.45); }
        wake();
      } else if (!isWhite && !down && !targetWhite) {
        const prog = Math.max(0, Math.min(1, (st - downStart) / Math.max(1, downEnd - downStart)));
        queued = 0; stage = "draining"; drain = prog <= 0 ? 1 : Math.min(1, Math.max(0.2, (0.5 - prog) / 0.35));
        wake();
      } else if (isWhite && !down) {
        if (st > upStart) return;
        const span = Math.max(1, upStart - upEnd), upProg = Math.max(0, Math.min(1, (upStart - st) / span));
        if (stage !== "filling" && targetWhite) buildProfiles();
        stage = "filling";
        if (upProg < 0.5 && st > 0) { targetWhite = true; drain = 0; queued += (-delta / (span * 0.5)) * full; }
        else { targetWhite = false; drain = st <= 0 ? 1 : Math.min(1, Math.max(0.15, (upProg - 0.5) / 0.35)); queued = Math.max(queued, visCells * 0.45); }
        wake();
      } else if (isWhite && down && targetWhite) {
        const upProg = Math.max(0, Math.min(1, (upStart - st) / Math.max(1, upStart - upEnd)));
        queued = 0; stage = "draining"; drain = upProg <= 0 ? 1 : Math.min(1, Math.max(0.2, (0.5 - upProg) / 0.35));
        wake();
      }
    }
    function update() {
      frame = (frame % 65535) + 1;
      let active = false;

      if (isWhite !== targetWhite) {
        if (queued <= 0) queued = cols * 6;
        if (pour(targetWhite, 6)) active = true;
        if (isCovered()) { setWorld(targetWhite, true); queued = 0; stage = "draining"; if (drain <= 0) drain = 0.25; }
      } else if (stage === "filling" && queued > 0 && pour(!isWhite, queued > visCells * 0.4 ? 4 : 1)) {
        active = true;
      }

      if (stage === "draining" && isWhite === targetWhite && drain > 0) {
        drain = Math.min(1, drain + 0.025);
        const bot = (rows - 1) * cols;
        for (let x = 0; x < cols; x++) {
          if ((drain >= crackT[x] || drain > 0.8) && (drain >= 1 || Math.random() < 0.6 + drain * 0.4) && color[bot + x]) {
            color[bot + x] = vel[bot + x] = 0; dirty[bot + x] = 1;
          }
        }
      }

      for (let y = rows - 2; y >= 0; y--) {
        const row = y * cols, next = (y + 1) * cols, ltr = ((y + frame) & 1) === 0;
        for (let s = 0; s < cols; s++) {
          const x = ltr ? s : cols - 1 - s, idx = row + x, c = color[idx];
          if (!c) continue;
          active = true;
          if (moved[idx] === frame) continue;

          const v = vel[idx];
          let drop = Math.max(1, Math.min(Math.ceil(v), maxVel));
          while (drop > 1 && (y + drop >= rows || color[(y + drop) * cols + x])) drop--;

          if (!color[(y + drop) * cols + x]) { move(idx, (y + drop) * cols + x, c, Math.min(v + accel, maxVel)); continue; }
          const d = Math.random() > 0.5 ? 1 : -1;
          for (const nx of [x + d, x - d]) {
            if (nx >= 0 && nx < cols && !color[next + nx] && !color[row + nx]) { move(idx, next + nx, c, 0); break; }
          }
        }
      }

      if (!active) for (let x = 0; x < cols; x++) if (color[(rows - 1) * cols + x]) { active = true; break; }
      return active || isWhite !== targetWhite || (stage === "filling" && queued > 0);
    }

    function loop() {
      const keep = update();
      for (let y = 0; y < rows; y++) {
        const row = y * cols, py = y * unit;
        for (let x = 0; x < cols; x++) {
          const idx = row + x;
          if (dirty[idx]) { buckets[color[idx]].push(x * unit, py); dirty[idx] = 0; }
        }
      }
      for (let c = 0; c <= 16; c++) {
        const pts = buckets[c];
        if (!pts.length) continue;
        if (c) ctx.fillStyle = palette[c];
        for (let i = 0; i < pts.length; i += 2) c ? ctx.fillRect(pts[i], pts[i + 1], unit, unit) : ctx.clearRect(pts[i], pts[i + 1], unit, unit);
        pts.length = 0;
      }
      if (!keep && stage === "draining" && drain >= 1) { stage = "idle"; drain = raf = 0; return; }
      raf = requestAnimationFrame(loop);
    }

    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => (window.innerWidth < 768 ? 32 : 88) !== lastCols ? resize() : updateMetrics());
    resize();
  }

  document.readyState === "loading"
    ? document.addEventListener("DOMContentLoaded", () => setTimeout(initSand, 0))
    : setTimeout(initSand, 0);
})();
