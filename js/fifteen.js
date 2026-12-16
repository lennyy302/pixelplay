/* PixelPlay — 15 Puzzle */
(function () {
  "use strict";

  // ——— DOM ———
  const boardEl = document.getElementById("board");
  const modeSel = document.getElementById("mode");
  const playerSideEl = document.getElementById("playerSide");
  const oppSideEl = document.getElementById("oppSide");
  const moveCountEl = document.getElementById("moveCount");
  const resetBtn = document.getElementById("resetBtn");
  const onlinePanel = document.getElementById("onlinePanel");
  const roomCodeEl = document.getElementById("roomCode");
  const codeSelect = document.getElementById("codeSelect");
  const hostBtn = document.getElementById("hostBtn");
  const joinBtn = document.getElementById("joinBtn");

  // ——— Constants ———
  const N = 4; // 4x4 grid
  const TILE_SIZE = 64 / N; // 16px per tile in 64px square
  const LIGHT = "#f0d9b5";
  const DARK = "#b58863";

  // ——— Game state ———
  let tiles = []; // array of 16 values (1-15, 0=empty)
  let emptyIdx = 15; // index of empty tile
  let moveCount = 0;
  let gameMode = "local"; // "local", "online"
  let playerColor = "host"; // "host" or "guest"
  let opponentColor = "guest";
  let gameOver = false;

  // ——— Initialise tiles ———
  function initTiles(scrambled) {
    tiles = Array.from({ length: N * N }, (_, i) => i + 1);
    tiles[N * N - 1] = 0; // empty tile at the end
    emptyIdx = N * N - 1;
    moveCount = 0;
    gameOver = false;
    if (scrambled) scramble();
    renderBoard();
    updateHud();
    attachClicks();
  }

  function scramble() {
    // Make N-1 random valid moves from solved state
    const moves = [];
    for (let i = 0; i < 100; i++) {
      const r = emptyIdx - emptyIdx % N;
      const l = emptyIdx - emptyIdx % N - 1;
      const d = emptyIdx + emptyIdx % N;
      const u = emptyIdx + emptyIdx % N + 1;
      const candidates = [];
      if (r >= 0 && tiles[r] !== undefined) candidates.push(r);
      if (l >= 0 && tiles[l] !== undefined) candidates.push(l);
      if (d < N * N && tiles[d] !== undefined) candidates.push(d);
      if (u < N * N && tiles[u] !== undefined) candidates.push(u);
      if (candidates.length === 0) break;
      const target = candidates[Math.floor(Math.random() * candidates.length)];
      // Swap
      [tiles[emptyIdx], tiles[target]] = [tiles[target], tiles[emptyIdx]];
      emptyIdx = target;
      moves.push(target);
    }
    // Check if solvable (for 15 puzzle, odd inversions = solvable)
    // For simplicity, just scramble and trust the user
  }

  function renderBoard() {
    boardEl.innerHTML = "";
    for (let i = 0; i < N * N; i++) {
      const tile = tiles[i];
      const sq = document.createElement("div");
      sq.className = "square";
      sq.dataset.idx = i;
      sq.style.background = (Math.floor(i / N) + i % N) % 2 ? DARK : LIGHT;

      if (tile === 0) {
        // Empty space - just a different background
        sq.style.background = "none";
        sq.style.border = "2px solid rgba(255,255,255,0.3)";
      } else {
        const ch = document.createElement("div");
        ch.className = "tile";
        ch.textContent = tile;
        sq.appendChild(ch);
      }

      sq.addEventListener("click", () => onTileClick(i));
      boardEl.appendChild(sq);
    }
  }

  function onTileClick(idx) {
    if (gameOver) return;

    // Can only move the empty tile into adjacent positions
    const row = Math.floor(idx / N);
    const col = idx % N;
    const emptyRow = Math.floor(emptyIdx / N);
    const emptyCol = emptyIdx % N;

    // Check if adjacent to empty
    if ((Math.abs(row - emptyRow) === 1 && col === emptyCol) ||
        (Math.abs(col - emptyCol) === 1 && row === emptyRow)) {
      // Swap tiles
      [tiles[emptyIdx], tiles[idx]] = [tiles[idx], tiles[emptyIdx]];
      emptyIdx = idx;
      moveCount++;
      renderBoard();
      updateHud();
      checkWin();
      takeTurn();
    }
  }

  function checkWin() {
    // Win condition: tiles 1-15 in order, empty at the end
    for (let i = 0; i < N * N - 1; i++) {
      if (tiles[i] !== i + 1) return;
    }
    if (tiles[N * N - 1] !== 0) return;
    gameOver = true;
    showGameOver("Puzzle solved!");
  }

  function updateHud() {
    playerSideEl.textContent = playerColor;
    oppSideEl.textContent = opponentColor;
    moveCountEl.textContent = moveCount;
  }

  function showGameOver(msg) {
    const overlay = document.getElementById("overlay");
    if (overlay) {
      overlay.classList.remove("hidden");
      overlay.querySelector("b").textContent = msg;
    }
  }

  // ——— Event listeners ———
  resetBtn.addEventListener("click", () => {
    initTiles(true);
    document.getElementById("overlay").classList.add("hidden");
  });

  modeSel.addEventListener("change", (e) => {
    gameMode = e.target.value;
    if (gameMode === "online") {
      onlinePanel.classList.remove("hidden");
      initOnline();
    } else {
      onlinePanel.classList.add("hidden");
    }
  });

  // ——— Online multiplayer (PeerJS) ———
  let peer = null;
  let isHost = false;

  function initOnline() {
    if (window.Peer) {
      setupPeer();
    } else {
      const script = document.createElement("script");
      script.src = "//unpkg.com/peerjs@1.5.2/dist/peerjs.min.js";
      script.onload = () => { peer = new window.Peer(); setupPeer(); };
      document.head.appendChild(script);
    }
  }

  function setupPeer() {
    const code = roomCodeEl.textContent || "local";
    peer = new Peer("pp-" + hashCode(code), { host: "peerjs.cloud", port: 443, secure: true });

    peer.on("open", (id) => {
      roomCodeEl.textContent = id.substring(0, 8) + "-" + id.substring(8, 15) + "-" + id.substring(15);
      isHost = true;
      peer.on("connection", conn => onPeerConnect(conn));
    });

    peer.on("error", err => toast(`Peer error: ${err.message}`));
  }

  function hashCode(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
    }
    return String(Math.abs(hash));
  }

  function generateCode() {
    const words = ["dog", "cat", "pig", "bird", "fish", "tree", "sky", "star", "moon", "sun"];
    const trio = words.sort(() => Math.random() - Math.random()).slice(0, 3);
    return trio.join("-");
  }

  hostBtn.addEventListener("click", () => {
    const code = generateCode();
    roomCodeEl.textContent = code;
    toast(`Hosting room: ${code}`);
  });

  joinBtn.addEventListener("click", () => {
    const code = codeSelect.value || prompt("Enter room code:");
    if (!code) return;
    roomCodeEl.textContent = code;
    toast(`Joining room: ${code}`);
  });

  function onPeerConnect(conn) {
    conn.on("move", (fromIdx) => {
      // Move tile from 'fromIdx' to empty position
      const emptyBefore = emptyIdx;
      [tiles[emptyBefore], tiles[fromIdx]] = [tiles[fromIdx], tiles[emptyBefore]];
      emptyIdx = emptyBefore;
      moveCount++;
      renderBoard();
      updateHud();
      checkWin();
    });
    conn.on("reset", () => {
      initTiles(true);
    });
  }

  // ——— Toast ———
  function toast(msg, dur = 2000) {
    let el = document.querySelector(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    requestAnimationFrame(() => el.classList.add("show"));
    setTimeout(() => el.classList.remove("show"), dur);
  }

  // ——— Start ———
  initTiles(true);
})();