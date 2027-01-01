const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

const resolution = 5;

// Marker für "leer" – wird nie gezeichnet, Canvas bleibt transparent
const bgColor = "transparent";

// Obergrenze der Fallgeschwindigkeit in Zellen pro Frame (Stabilität)
const maxFallSpeed = 20;
const velocityIncrementFactor = .125;

// Wie stark die Helligkeit pro Korn variiert (0–50 empfohlen)
const lightnessVariance = 5;

let cols;
let rows;
let grid;

// Frame-Zähler: Partikel merken sich den Frame, in dem sie sich
// zuletzt bewegt haben – so kann keines zweimal pro Frame fallen
let frameCount = 0;

// Bürstenfarbe (Hex) – einzige Stelle, an der die Farbe definiert wird
let brushColorHex = "#353535"; // rot
// RGB wird daraus abgeleitet, zum Variieren der einzelnen Körner
let brushColorRGB = hexToRgb(brushColorHex);
// Global, damit controls.js den Pinsel ändern kann
let minBrushSize = 1;
let maxBrushSize = 25;

function hexToRgb(hex) {
  let r = 0, g = 0, b = 0;
  const h = hex.replace("#", "");
  if (h.length === 3) {
    r = parseInt(h[0] + h[0], 16);
    g = parseInt(h[1] + h[1], 16);
    b = parseInt(h[2] + h[2], 16);
  } else if (h.length === 6) {
    r = parseInt(h.slice(0, 2), 16);
    g = parseInt(h.slice(2, 4), 16);
    b = parseInt(h.slice(4, 6), 16);
  }
  return { r, g, b };
}

// Jedes Korn bekommt eine leicht abweichende Helligkeit, Ausgabe als rgb()
function varyColor(baseRgb) {
  const amount = (Math.random() - 0.5) * 2 * lightnessVariance * 2.55;
  const r = Math.max(0, Math.min(255, Math.round(baseRgb.r + amount)));
  const g = Math.max(0, Math.min(255, Math.round(baseRgb.g + amount)));
  const b = Math.max(0, Math.min(255, Math.round(baseRgb.b + amount)));
  return `rgb(${r}, ${g}, ${b})`;
}

// Bürstenfarbe per Hex setzen (RGB wird automatisch abgeleitet)
function setBrushColor(hex) {
  brushColorHex = hex;
  brushColorRGB = hexToRgb(hex);
}

class Particle {
  constructor(color) {
    this.color = color;
    this.changed = true;
    this.velocity = 0;
    this.movedFrame = -1;
  }

  // "Leer" wird direkt aus der Farbe abgeleitet – kein separates Flag
  isEmpty() {
    return this.color === bgColor;
  }

  // Nur Farbe/Änderung – Velocity wird bewusst NICHT mehr hier
  // erhöht, sondern gezielt in updateGrid() beim freien Fall
  setColor(color) {
    this.color = color;
    this.changed = true;
  }
}

function createGrid(cols, rows) {
  const arr = [];

  for (let i = 0; i < rows; i++) {
    arr[i] = [];

    for (let j = 0; j < cols; j++) {
      arr[i][j] = new Particle(bgColor);
    }
  }

  return arr;
}

function resizeCanvas() {
  const oldGrid = grid;
  const oldCols = cols;
  const oldRows = rows;

  cols = Math.floor(window.innerWidth / resolution);
  rows = Math.floor(window.innerHeight / resolution);

  canvas.width = cols * resolution;
  canvas.height = rows * resolution;

  const newGrid = createGrid(cols, rows);

  // Vorhandene Partikel übernehmen, wo sie reinpassen
  const copyCols = Math.min(oldCols ?? 0, cols);
  const copyRows = Math.min(oldRows ?? 0, rows);

  if (oldGrid) {
    for (let y = 0; y < copyRows; y++) {
      for (let x = 0; x < copyCols; x++) {
        const p = oldGrid[y][x];
        if (!p.isEmpty()) {
          newGrid[y][x].color = p.color;
          newGrid[y][x].changed = true;
          newGrid[y][x].velocity = p.velocity;
        }
      }
    }
  }

  grid = newGrid;
}

window.addEventListener("resize", resizeCanvas);

resizeCanvas();

// Canvas hat pointer-events: none -> Events landen auf window.
// So bleibt jeder Klick HINTEN (auf Bild-Link, Text-Link) voll funktional,
// während er VORNE gleichzeitig Sand auslöst.
//
// Pointer-Events statt Maus-Events: identische Logik, funktionieren
// aber zusätzlich auf Touchgeräten (Finger statt Maus).
//
// Position wird gemerkt und im Loop kontinuierlich Sand gespawnt,
// solange der Zeiger gehalten wird ("Sandstrahl").
let isPointerDown = false;
let pointerX = 0;
let pointerY = 0;

window.addEventListener("pointerdown", (event) => {
  if (event.target.closest(".control-panel")) {
    return;
  }
  isPointerDown = true;
  pointerX = event.clientX;
  pointerY = event.clientY;
  // Sofortiger erster Hauch Sand, bevor der Loop übernimmt
  addSand(event.clientX, event.clientY);
});

window.addEventListener("pointermove", (event) => {
  pointerX = event.clientX;
  pointerY = event.clientY;

  if (isPointerDown) {
    addSand(event.clientX, event.clientY);
  }
});

window.addEventListener("pointerup", () => {
  isPointerDown = false;
});

window.addEventListener("pointercancel", () => {
  isPointerDown = false;
});

window.addEventListener("pointerleave", () => {
  isPointerDown = false;
});

// Statt eines Event-Objekts nimmt addSand Koordinaten entgegen,
// damit es sowohl aus Events als auch aus dem Loop aufrufbar ist.
// Sand wird ausschließlich in LEERE Zellen platziert: Existierender
// Sand wird weder neu eingefärbt noch zeigt sich der Spawnpunkt
// als heller Fleck im Hügel.
function addSand(posX, posY) {
  const x = Math.floor(posX / resolution);
  const y = Math.floor(posY / resolution);

  // Picks a random integer between minBrushSize and maxBrushSize
  const randomSize = Math.floor(Math.random() * (maxBrushSize - minBrushSize + 1)) + minBrushSize;
  const radius = Math.floor(randomSize / 2);

  for (let i = y - radius; i <= y + radius; i++) {
    for (let j = x - radius; j <= x + radius; j++) {
      // Calculate squared distance from the brush center
      const dx = j - x;
      const dy = i - y;
      if (dx * dx + dy * dy > radius * radius) {
        continue;
      }

      if (Math.random() > 0.75) {
        continue;
      }

      if (
        withinCols(j) &&
        withinRows(i) &&
        grid[i][j].isEmpty()
      ) {
        const grainColor = varyColor(brushColorRGB);
        grid[i][j].setColor(grainColor);
        grid[i][j].velocity = 0;
      }
    }
  }
}
/* old function, brush is square *//*
function addSand(posX, posY) {
  const x = Math.floor(posX / resolution);
  const y = Math.floor(posY / resolution);
  
  // Picks a random integer between minBrushSize and maxBrushSize
  const randomSize = Math.floor(Math.random() * (maxBrushSize - minBrushSize + 1)) + minBrushSize;
  const extent = Math.floor(randomSize / 2);

  for (let i = y - extent; i <= y + extent; i++) {
    for (let j = x - extent; j <= x + extent; j++) {
      if (Math.random() > 0.75) {
        continue;
      }

      if (
        withinCols(j) &&
        withinRows(i) &&
        grid[i][j].isEmpty()
      ) {
        const grainColor = varyColor(brushColorRGB);
        grid[i][j].setColor(grainColor);
        grid[i][j].velocity = 0;
      }
    }
  }
}
*/

function withinCols(x) {
  return x >= 0 && x < cols;
}

function withinRows(y) {
  return y >= 0 && y < rows;
}

function updateGrid() {
  for (let y = rows - 1; y >= 0; y--) {
    for (
      let x = 0;
      x < cols;
      x += Math.random() > 0.2 ? 1 : 2
    ) {
      const currParticle = grid[y][x];

      if (
        withinRows(y + 1) &&
        !currParticle.isEmpty() &&
        // Dieses Frame noch nicht bewegt -> maximal ein Zug pro Korn
        currParticle.movedFrame !== frameCount
      ) {
        const currVelocity = currParticle.velocity;
        const currColor = currParticle.color;

        // Mind. 1 Zelle fallen, höchstens maxFallSpeed
        let fallPos = Math.max(
          1,
          Math.min(Math.ceil(currVelocity), maxFallSpeed)
        );

        while (
          fallPos > 1 &&
          (!withinRows(y + fallPos) ||
            !grid[y + fallPos][x].isEmpty())
        ) {
          fallPos -= 1;
        }

        const below = grid[y + fallPos][x].isEmpty();
        const randomPos = Math.random() > 0.5 ? 1 : -1;

        const randomDiagonal1 =
          withinCols(x + randomPos) &&
          grid[y + 1][x + randomPos].isEmpty() &&
          grid[y][x + randomPos].isEmpty();

        const randomDiagonal2 =
          withinCols(x - randomPos) &&
          grid[y + 1][x - randomPos].isEmpty() &&
          grid[y][x - randomPos].isEmpty();

        if (!below && !randomDiagonal1 && !randomDiagonal2) {
          continue;
        }

        // Zelle freigeben: leer, keine Rest-Velocity
        currParticle.setColor(bgColor);
        currParticle.velocity = 0;

        if (below) {
          // Freier Fall: beschleunigen
          const target = grid[y + fallPos][x];
          target.velocity = Math.min(
            currVelocity + velocityIncrementFactor,
            maxFallSpeed
          );
          target.setColor(currColor);
          target.movedFrame = frameCount;
        } else if (randomDiagonal1) {
          // Seitliches Rutschen: Velocity zurücksetzen
          const target = grid[y + 1][x + randomPos];
          target.velocity = 0;
          target.setColor(currColor);
          target.movedFrame = frameCount;
        } else if (randomDiagonal2) {
          const target = grid[y + 1][x - randomPos];
          target.velocity = 0;
          target.setColor(currColor);
          target.movedFrame = frameCount;
        }
      }
    }
  }
}

function renderGrid() {
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (grid[y][x].changed) {
        if (grid[y][x].isEmpty()) {
          // Leere Zellen freirubbeln, damit Inhalt dahinter durchscheint
          ctx.clearRect(
            x * resolution,
            y * resolution,
            resolution,
            resolution
          );
        } else {
          ctx.fillStyle = grid[y][x].color;
          ctx.fillRect(
            x * resolution,
            y * resolution,
            resolution,
            resolution
          );
        }

        grid[y][x].changed = false;
      }
    }
  }
}

// Wird vom Clear-Button in controls.js aufgerufen – deshalb global
function clearGrid() {
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      grid[i][j].color = bgColor;
      grid[i][j].velocity = 0;
      grid[i][j].changed = false;
    }
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function loop() {
  frameCount++;

  // Sandstrahl: solange der Zeiger gehalten wird, kommt jede Frame
  // neuer Sand an der letzten bekannten Position nach
  if (isPointerDown) {
    addSand(pointerX, pointerY);
  }

  updateGrid();
  renderGrid();
  requestAnimationFrame(loop);
}

loop();