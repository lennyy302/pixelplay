/* PixelPlay — Connect Four */
(function () {
  "use strict";

  // ——— DOM ———
  const boardEl = document.getElementById("board");
  const modeSel = document.getElementById("mode");
  const playerSideEl = document.getElementById("playerSide");
  const oppSideEl = document.getElementById("oppSide");
  const scoreEl = document.getElementById("score");
  const oppScoreEl = document.getElementById("oppScore");
  const resetBtn = document.getElementById("resetBtn");
  const onlinePanel = document.getElementById("onlinePanel");
  const roomCodeEl = document.getElementById("roomCode");
  const codeSelect = document.getElementById("codeSelect");
  const hostBtn = document.getElementById("hostBtn");
  const joinBtn = document.getElementById("joinBtn");

  // ——— Constants ———
  const COLS = 7;
  const ROWS = 6;
  const SQUARE = 64;
  const TILE = SQUARE / 8;
  const LIGHT = "#f0d9b5";
  const DARK = "#b58863";
  const RED = "#e74c3c";
  const YELLOW = "#f1c40f";

  // ——— Game state ———
  let grid = []; // array of columns, each is an array of rows (0=empty, 1=Red, 2=Yellow)
  let turn = 1; // 1=Red (host), 2=Yellow (guest)
  let selectedCol = null;
  let gameOver = false;
  let gameMode = "local"; // "local", "online"
  let playerColor = "r"; // "r" = Red (host), "y" = Yellow (guest)
  let opponentColor = "y";
  let hostWins = 0;
  let guestWins = 0;
  let moveCount = 0;

  // Initialise grid
  function initGrid() {
    grid = [];
    for (let c = 0; c < COLS; c++) {
      grid[c] = Array.from({ length: ROWS }, () => 0);
    }
  }

  // ——— Render board ———
  function renderBoard() {
    boardEl.innerHTML = "";
    // Draw columns from bottom up
    for (let c = 0; c < COLS; c++) {
      for (let r = ROWS - 1; r >= 0; r--) {
        const cell = document.createElement("div");
        cell.className = "cell";
        cell.dataset.c = c;
        cell.dataset.r = r;
        cell.style.background = (r + c) % 2 ? DARK : LIGHT;

        const piece = grid[c][r];
        if (piece) {
          cell.style.background = piece === 1 ? RED : YELLOW;
          // Add disc icon
          const disc = document.createElement("div");
          disc.className = "disc";
          disc.style.background = piece === 1 ? RED : YELLOW;
          disc.style.width = "36px";
          disc.style.height = "36px";
          disc.style.borderRadius = "6px";
          cell.appendChild(disc);
        }

        cell.addEventListener("click", () => onColumnClick(c));
        boardEl.appendChild(cell);
      }
    }
    updateHud();
    checkWin();
  }

  function onColumnClick(col) {
    if (gameOver || gameMode === "online" && !isHost) return;

    // Find lowest empty row in this column
    let row = -1;
    for (let r = 0; r < ROWS; r++) {
      if (grid[col][r] === 0) { row = r; break; }
    }
    if (row === -1) return; // column full

    // Drop piece
    grid[col][row] = turn;
    selectedCol = col;
    renderBoard();
    moveCount++;

    if (checkWin()) {
      gameOver = true;
      const winner = turn === 1 ? "Red" : "Yellow";
      showGameOver(`${winner} wins!`);
    } else if (isBoardFull()) {
      showGameOver("Draw");
    } else {
      turn = turn === 1 ? 2 : 1;
      renderBoard();
    }
  }

  function isBoardFull() {
    return grid[col].every(col => col.every(cell => cell !== 0)); // simplified
  }

  function checkWin() {
    // Check last dropped piece for 4 in a row
    // We need to know the last dropped position - track it
    // For simplicity, check the whole board
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const piece = grid[c][r];
        if (!piece) continue;
        // Horizontal
        let count = 1;
        for (let k = 1; k <= 3; k++) if (c + k < COLS && grid[c + k][r] === piece) count++;
        for (let k = 1; k <= 3; k++) if (c - k >= 0 && grid[c - k][r] === piece) count++;
        if (count >= 4) return true;
        // Vertical
        count = 1;
        for (let k = 1; k <= 3; k++) if (r + k < ROWS && grid[c][r + k] === piece) count++;
        for (let k = 1; k <= 3; k++) if (r - k >= 0 && grid[c][r - k] === piece) count++;
        if (count >= 4) return true;
        // Diagonal down-right
        count = 1;
        for (let k = 1; k <= 3; k++) if (c + k < COLS && r + k < ROWS && grid[c + k][r + k] === piece) count++;
        for (let k = 1; k <= 3; k++) if (c - k >= 0 && r - k >= 0 && grid[c - k][r - k] === piece) count++;
        if (count >= 4) return true;
        // Diagonal up-right
        count = 1;
        for (let k = 1; k <= 3; k++) if (c + k < COLS && r - k >= 0 && grid[c + k][r - k] === piece) count++;
        for (let k = 1; k <= 3; k++) if (c - k >= 0 && r + k < ROWS && grid[c - k][r + k] === piece) count++;
        if (count >= 4) return true;
      }
    }
    return false;
  }

  function showGameOver(msg) {
    const overlay = document.getElementById("overlay");
    if (overlay) {
      overlay.classList.remove("hidden");
      overlay.querySelector("b").textContent = msg;
    }
  }

  function updateHud() {
    playerSideEl.textContent = playerColor === "r" ? "Red" : "Yellow";
    oppSideEl.textContent = opponentColor === "r" ? "Red" : "Yellow";
    scoreEl.textContent = hostWins;
    oppScoreEl.textContent = guestWins;
  }

  // ——— Event listeners ———
  resetBtn.addEventListener("click", () => {
    initGrid();
    turn = 1;
    gameOver = false;
    moveCount = 0;
    renderBoard();
    updateHud();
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
  let conn = null;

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

  function hostGame() {
    const code = generateCode();
    roomCodeEl.textContent = code;
    isHost = true;
    conn = peer.connect(code, { label: "connect4" });
    setupConnection(conn);
    toast(`Hosting room: ${code}`);
  }

  function joinGame(code) {
    code = PixelOnline.normalize(code) || generateCode();
    roomCodeEl.textContent = code;
    conn = peer.connect(code, { label: "connect4" });
    setupConnection(conn);
    toast(`Joining room: ${code}`);
  }

  function setupConnection(conn) {
    conn.on("open", () => {
      toast("Connected to opponent");
    });

    conn.on("drop", (col) => {
      // Apply drop on guest board
      const row = findLowestRow(col);
      grid[col][row] = turn;
      turn = turn === 1 ? 2 : 1;
      renderBoard();
      moveCount++;
      checkWin();
    });

    conn.on("reset", () => {
      resetBtn.click();
    });

    conn.on("disconnect", () => {
      toast("Opponent disconnected");
      gameMode = "local";
      onlinePanel.classList.add("hidden");
    });
  }

  function onPeerConnect(conn) {
    this.conn = conn;
    setupConnection(conn);
  }

  function broadcastDrop(col) {
    if (!conn || !conn.open) return;
    conn.send({ type: "drop", col: col });
  }

  function broadcastReset() {
    if (!conn || !conn.open) return;
    conn.send({ type: "reset" });
  }

  hostBtn.addEventListener("click", () => hostGame());
  joinBtn.addEventListener("click", () => {
    const code = codeSelect.value || prompt("Enter room code:");
    if (!code) return;
    joinGame(code);
  });

  modeSel.addEventListener("change", (e) => {
    gameMode = e.target.value;
    if (gameMode === "online") {
      onlinePanel.classList.remove("hidden");
      initOnline();
    } else {
      onlinePanel.classList.add("hidden");
      if (conn) {
        try { conn.close(); } catch (e) {}
        conn = null;
      }
      isHost = false;
    }
  });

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
  initGrid();
  renderBoard();
})();