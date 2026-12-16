/* PixelPlay — Battleship */
(function () {
  "use strict";

  // ——— DOM ———
  const boardEl = document.getElementById("board");
  const modeSel = document.getElementById("mode");
  const playerSideEl = document.getElementById("playerSide");
  const oppSideEl = document.getElementById("oppSide");
  const hitCountEl = document.getElementById("hitCount");
  const resetBtn = document.getElementById("resetBtn");
  const onlinePanel = document.getElementById("onlinePanel");
  const roomCodeEl = document.getElementById("roomCode");
  const codeSelect = document.getElementById("codeSelect");
  const hostBtn = document.getElementById("hostBtn");
  const joinBtn = document.getElementById("joinBtn");

  // ——— Constants ———
  const COLS = 10;
  const ROWS = 10;
  const LIGHT = "#f0d9b5";
  const DARK = "#b58863";

  // Ship definitions: length and positions
  const SHIPS = {
    red: [5, 4, 3, 3, 2], // Carrier, Battleship, Cruiser, Sub, Destroyer
    blue: [5, 4, 3, 3, 2]
  };

  // ——— Game state ———
  let board = Array(COLS * ROWS).fill(0); // 0=empty, 1=Red ship, 2=Blue ship, 3=Red hit, 4=Blue hit
  let turn = 1; // 1=Red (host), 2=Blue (guest)
  let placedShips = { red: 0, blue: 0 };
  let gameMode = "local"; // "local", "online"
  let playerColor = "r"; // "r" = Red (host), "b" = Blue (guest)
  let opponentColor = "b";
  let hitsThisTurn = 0;

  // ——— Initialise board ———
  function initBoard() {
    board = Array(COLS * ROWS).fill(0);
    placedShips = { red: 0, blue: 0 };
    turn = 1;
    hitsThisTurn = 0;
    renderBoard();
    updateHud();
    attachClicks();
  }

  function renderBoard() {
    boardEl.innerHTML = "";
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const idx = r * COLS + c;
        const sq = document.createElement("div");
        sq.className = "square";
        sq.dataset.r = r;
        sq.dataset.c = c;
        sq.style.background = (r + c) % 2 ? DARK : LIGHT;

        const cell = board[idx];
        if (cell === 1 || cell === 3) { // Red ship or hit
          sq.style.background = "#e74c3c";
          if (cell === 3) {
            // Add hit marker
            const hit = document.createElement("div");
            hit.className = "hit-marker";
            hit.textContent = "✕";
            sq.appendChild(hit);
          }
        } else if (cell === 2 || cell === 4) { // Blue ship or hit
          sq.style.background = "#3498db";
          if (cell === 4) {
            const hit = document.createElement("div");
            hit.className = "hit-marker";
            hit.textContent = "✕";
            sq.appendChild(hit);
          }
        }

        sq.addEventListener("click", () => onSquareClick(r, c));
        boardEl.appendChild(sq);
      }
    }
    updateHud();
  }

  function attachClicks() {
    document.querySelectorAll(".square").forEach(sq => {
      sq._click = () => onSquareClick(parseInt(sq.dataset.r), parseInt(sq.dataset.c));
      sq.addEventListener("click", sq._click);
    });
  }

  function onSquareClick(r, c) {
    if (gameMode === "online" && !isHost) return;

    const idx = r * COLS + c;

    if (placingShips) {
      // Placement mode
      if (board[idx] === 0) {
        board[idx] = turn;
        if (turn === 1) placedShips.red++; else placedShips.blue++;
        renderBoard();
      }
      // Check if all ships placed
      if (placedShips.red === 15 && placedShips.blue === 15) {
        placingShips = false;
        toast("Ships placed! Guest guesses first.");
      }
      return;
    }

    // Firing mode
    const cell = board[idx];
    // Already fired at this cell
    if (cell === 3 || cell === 4) return;

    if (turn === 1) { // Red's turn
      board[idx] = 3; // Red hit
      hitsThisTurn = 1;
      // Check if all blue ships sunk
      if (checkSunk(2)) {
        gameOver = true;
        showGameOver("Red wins!");
      }
    } else { // Blue's turn
      board[idx] = 4; // Blue hit
      hitsThisTurn = 1;
      if (checkSunk(1)) {
        gameOver = true;
        showGameOver("Blue wins!");
      }
    }
    renderBoard();
    updateHud();
    takeTurn();
  }

  function checkSunk(shipId) {
    // Check if all cells of a particular ship type are hit
    let remaining = 0;
    for (let i = 0; i < board.length; i++) {
      if (board[i] === shipId || board[i] === shipId + 1) remaining++;
    }
    return remaining === 0;
  }

  function updateHud() {
    playerSideEl.textContent = playerColor === "r" ? "Red" : "Blue";
    oppSideEl.textContent = opponentColor === "r" ? "Red" : "Blue";
    hitCountEl.textContent = hitsThisTurn > 0 ? hitsThisTurn : Math.max(0, (board.filter(x => x === 3 || x === 4).length));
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
    initBoard();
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
    placingShips = true;
  });

  joinBtn.addEventListener("click", () => {
    const code = codeSelect.value || prompt("Enter room code:");
    if (!code) return;
    roomCodeEl.textContent = code;
    toast(`Joining room: ${code}`);
  });

  function onPeerConnect(conn) {
    conn.on("fire", (target) => {
      const [r, c] = target.split("-").map(Number);
      onSquareClick(r, c);
    });
    conn.on("place", (shipData) => {
      // Apply ship placement from host
      placingShips = true;
    });
    conn.on("reset", () => {
      initBoard();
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
  let placingShips = false;
  initBoard();
})();