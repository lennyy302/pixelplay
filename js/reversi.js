/* PixelPlay — Reversi */
(function () {
  "use strict";

  // ——— DOM ———
  const boardEl = document.getElementById("board");
  const modeSel = document.getElementById("mode");
  const playerSideEl = document.getElementById("playerSide");
  const oppSideEl = document.getElementById("oppSide");
  const flipCountEl = document.getElementById("flipCount");
  const resetBtn = document.getElementById("resetBtn");
  const onlinePanel = document.getElementById("onlinePanel");
  const roomCodeEl = document.getElementById("roomCode");
  const codeSelect = document.getElementById("codeSelect");
  const hostBtn = document.getElementById("hostBtn");
  const joinBtn = document.getElementById("joinBtn");

  // ——— Constants ———
  const SQUARE = 64;
  const LIGHT = "#f0d9b5";
  const DARK = "#b58863";

  // ——— Game state ———
  // 0 = empty, 1 = Black (host), 2 = White (guest)
  let board = Array(64).fill(0);
  let turn = 1; // 1=Black, 2=White
  let selected = null;
  let flipsThisTurn = 0;
  let gameOver = false;
  let gameMode = "local"; // "local", "online"
  let playerColor = "b"; // "b" = Black (host), "w" = White (guest)
  let opponentColor = "w";
  let blackFlips = 0;
  let whiteFlips = 0;

  // Starting position: 2 black, 2 white in center
  function initBoard() {
    board = Array(64).fill(0);
    board[27] = 2; // White
    board[36] = 2; // White
    board[28] = 1; // Black
    board[35] = 1; // Black
    renderBoard();
    updateHud();
    attachClicks();
  }

  function renderBoard() {
    boardEl.innerHTML = "";
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = document.createElement("div");
        sq.className = "square";
        sq.dataset.r = r;
        sq.dataset.c = c;
        sq.style.background = (r + c) % 2 ? DARK : LIGHT;

        const piece = board[r * 8 + c];
        if (piece) {
          const ch = piece === 1 ? "♚" : "♔";
          const el = document.createElement("div");
          el.className = "piece";
          el.textContent = ch;
          sq.appendChild(el);
        }

        sq.addEventListener("click", () => onSquareClick(r, c));
        boardEl.appendChild(sq);
      }
    }
  }

  function attachClicks() {
    document.querySelectorAll(".square").forEach(sq => {
      sq._click = () => onSquareClick(parseInt(sq.dataset.r), parseInt(sq.dataset.c));
      sq.addEventListener("click", sq._click);
    });
  }

  function onSquareClick(r, c) {
    if (gameOver) return;
    const idx = r * 8 + c;
    const piece = board[idx];

    // Can only place your own pieces
    if (piece !== 0) return;

    // Check if this move flips any discs
    const flipped = canFlip(r, c, turn);
    if (!flipped) return;

    // Place piece and flip
    board[idx] = turn;
    flipThisMove(r, c);
    renderBoard();
    updateHud();
    checkGameOver();

    // Switch turn
    turn = turn === 1 ? 2 : 1;
    selected = null;
    attachClicks();
  }

  function canFlip(r, c, player) {
    const opponent = player === 1 ? 2 : 1;
    const directions = [
      [-1, -1], [-1, 0], [-1, 1],
      [0, -1],           [0, 1],
      [1, -1],  [1, 0],  [1, 1]
    ];

    let anyFlipped = false;
    for (const [dr, dc] of directions) {
      let rr = r + dr, cc = c + dc;
      let foundOpponent = false;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        const piece = board[rr * 8 + cc];
        if (piece === 0) break; // empty - no flip in this direction
        if (piece === player) {
          if (foundOpponent) anyFlipped = true;
          break;
        }
        if (piece === opponent) {
          foundOpponent = true;
          rr += dr; cc += dc;
          continue;
        }
        break;
      }
    }
    return anyFlipped;
  }

  function flipThisMove(r, c) {
    const player = turn;
    const opponent = player === 1 ? 2 : 1;
    flipsThisTurn = 0;

    const directions = [
      [-1, -1], [-1, 0], [-1, 1],
      [0, -1],           [0, 1],
      [1, -1],  [1, 0],  [1, 1]
    ];

    for (const [dr, dc] of directions) {
      const toFlip = [];
      let rr = r + dr, cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) {
        const piece = board[rr * 8 + cc];
        if (piece === 0) break;
        if (piece === player) {
          toFlip.forEach(([fr, fc]) => {
            board[fr * 8 + fc] = player;
            flipsThisTurn++;
          });
          break;
        }
        if (piece === opponent) {
          toFlip.push([rr, cc]);
          rr += dr; cc += dc;
          continue;
        }
        break;
      }
    }

    // Update flip counts
    if (player === 1) blackFlips += flipsThisTurn;
    else whiteFlips += flipsThisTurn;
  }

  function updateHud() {
    playerSideEl.textContent = playerColor === "b" ? "Black" : "White";
    oppSideEl.textContent = opponentColor === "b" ? "Red" : "White";
    flipCountEl.textContent = flipsThisTurn > 0 ? flipsThisTurn : (blackFlips + whiteFlips);
  }

  function checkGameOver() {
    // Check if either player has valid moves
    let blackMoves = 0, whiteMoves = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r * 8 + c] === 0) {
          if (canFlip(r, c, 1)) blackMoves++;
          if (canFlip(r, c, 2)) whiteMoves++;
        }
      }
    }
    if (blackMoves === 0 && whiteMoves === 0) {
      gameOver = true;
      const blackCount = board.filter(p => p === 1).length;
      const whiteCount = board.filter(p => p === 2).length;
      const winner = blackCount > whiteCount ? "Black wins" : whiteCount > blackCount ? "White wins" : "Draw";
      showGameOver(winner);
    }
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
    turn = 1;
    gameOver = false;
    flipsThisTurn = 0;
    blackFlips = 0;
    whiteFlips = 0;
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
    conn.on("move", (moveData) => {
      const { r, c } = moveData;
      if (isValidPlacement(r, c, turn)) {
        board[r * 8 + c] = turn;
        flipThisMove(r, c);
        renderBoard();
        updateHud();
        checkGameOver();
      }
    });
    conn.on("reset", () => {
      resetBtn.click();
    });
  }

  function isValidPlacement(r, c, player) {
    return canFlip(r, c, player);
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
  initBoard();
})();