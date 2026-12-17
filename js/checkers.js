/* PixelPlay — Checkers */
(function () {
  "use strict";

  // ——— DOM ———
  const boardEl = document.getElementById("board");
  const modeSel = document.getElementById("mode");
  const playerSideEl = document.getElementById("playerSide");
  const oppSideEl = document.getElementById("oppSide");
  const kingCountEl = document.getElementById("kingCount");
  const resetBtn = document.getElementById("resetBtn");
  const onlinePanel = document.getElementById("onlinePanel");
  const roomCodeEl = document.getElementById("roomCode");
  const codeSelect = document.getElementById("codeSelect");
  const hostBtn = document.getElementById("hostBtn");
  const joinBtn = document.getElementById("joinBtn");

  // ——— Constants ———
  const SQUARE = 64;
  const TILE = SQUARE / 8;
  const LIGHT = "#f0d9b5";
  const DARK = "#b58863";

  // ——— Game state ———
  // 0 = empty, 1 = Red man, 2 = Red king, 3 = Black man, 4 = Black king
  let board = Array(64).fill(0);
  let turn = 1; // 1 = Red, 3 = Black
  let selected = null; // {r, c}
  let kings = { r: 0, b: 0 };
  let moveCount = 0;
  let gameMode = "local"; // "local", "online"
  let playerColor = "r"; // "r" = Red (host), "b" = Black (guest)
  let opponentColor = "b";

  // ——— Initialise board ———
  function initBoard() {
    // Red pieces on rows 0-2, Black on rows 5-7
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) board[r * 8 + c] = 1; // Red man
      }
    }
    for (let r = 5; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) board[r * 8 + c] = 3; // Black man
      }
    }
    renderBoard();
    updateHud();
    attachSquareClicks();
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
          const type = piece % 2 === 1 ? "man" : "king";
          const color = piece <= 2 ? "r" : "b";
          const ch = color === "r" ? (type === "man" ? "♟️" : "♔") : (type === "man" ? "♙" : "♕");
          const chEl = document.createElement("div");
          chEl.className = "piece";
          chEl.textContent = ch;
          sq.appendChild(chEl);
        }

        sq.addEventListener("click", () => onSquareClick(r, c));
        boardEl.appendChild(sq);
      }
    }
  }

  function attachSquareClicks() {
    document.querySelectorAll(".square").forEach(sq => {
      sq._click = () => onSquareClick(parseInt(sq.dataset.r), parseInt(sq.dataset.c));
      sq.addEventListener("click", sq._click);
    });
  }

  function onSquareClick(r, c) {
    if (gameMode === "online" && !isHost) return;

    const idx = r * 8 + c;
    const piece = board[idx];

    // Can only select your own pieces
    if (piece && piece !== playerColor) return;

    if (!selected && piece && isValidStart(r, c)) {
      selected = { r, c };
      highlightValidMoves(r, c);
      return;
    }

    if (selected) {
      const moveOk = tryMove(selected.r, selected.c, r, c);
      if (moveOk) {
        selected = null;
        renderBoard();
        updateHud();
        checkGameOver();
        // Broadcast move to opponent
        broadcastMove(selected?.r ?? selected.r, selected?.c ?? selected.c, r, c);
      } else {
        selected = null;
        renderBoard();
      }
    }
  }

  function isValidStart(r, c) {
    const piece = board[r * 8 + c];
    if (!piece || piece !== playerColor) return false;
    // Simple: any diagonal forward move (or capture)
    const dir = piece === 1 ? 1 : -1; // Red goes down, Black goes up
    const possibilities = [
      { r: r + dir, c: c - 1 },
      { r: r + dir, c: c + 1 }
    ];
    return possibilities.some(p => p.r >= 0 && p.r < 8 && p.c >= 0 && p.c < 8 &&
      (board[p.r * 8 + p.c] === 0 || (board[p.r * 8 + p.c] >= 3 && (board[p.r * 8 + p.c] % 2 === 1) !== (piece % 2 === 1))));
  }

  function tryMove(fr, fc, to, tc) {
    const piece = board[fr * 8 + fc];
    const target = board[to * 8 + tc];

    // Must be a diagonal move
    const dr = Math.abs(to - fr);
    const dc = Math.abs(tc - fc);
    if (dr !== dc || dr !== 1) return false;

    // Target must be empty or a capturable opponent
    if (target !== 0 && target === piece) return false; // own piece
    if (target !== 0 && ((piece <= 2 && target >= 3) || (piece >= 3 && target <= 2))) {
      // Capture!
      const capR = (fr + to) / 2;
      const capC = (fc + tc) / 2;
      board[capR * 8 + capC] = 0; // remove captured
    }

    // Move piece
    board[to * 8 + tc] = piece;
    board[fr * 8 + fc] = 0;

    // Promote to king
    if ((piece <= 2 && to === 7) || (piece >= 3 && to === 0)) {
      board[to * 8 + tc] = piece + 2; // become king
      kings[piece <= 2 ? "r" : "b"]++;
    }

    turn = turn === 1 ? 3 : 1; // switch
    moveCount++;
    renderBoard();
    updateHud();
    checkGameOver();
    return true;
  }

  function checkGameOver() {
    // Check if either player has no legal moves
    let redMoves = 0, blackMoves = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r * 8 + c];
        if (p === 1 || p === 3) {
          // Check diagonals
          const dir = p === 1 ? 1 : -1;
          if (r + dir >= 0 && r + dir < 8 && c - 1 >= 0 && c - 1 < 8 && board[(r + dir) * 8 + (c - 1)] !== p) redMoves++;
          if (r + dir >= 0 && r + dir < 8 && c + 1 >= 0 && c + 1 < 8 && board[(r + dir) * 8 + (c + 1)] !== p) redMoves++;
          if (p === 3 || p === 1) { // kings can go both ways
            if (r - dir >= 0 && r - dir < 8 && c - 1 >= 0 && c - 1 < 8 && board[(r - dir) * 8 + (c - 1)] !== p) blackMoves++;
            if (r - dir >= 0 && r - dir < 8 && c + 1 >= 0 && c + 1 < 8 && board[(r - dir) * 8 + (c + 1)] !== p) blackMoves++;
          }
        }
      }
    }
    if (redMoves === 0 && blackMoves > 0) showGameOver("Black wins");
    if (blackMoves === 0 && redMoves > 0) showGameOver("Red wins");
  }

  function showGameOver(msg) {
    const overlay = document.getElementById("overlay");
    if (overlay) {
      overlay.classList.remove("hidden");
      overlay.querySelector("b").textContent = msg;
    }
  }

  function updateHud() {
    playerSideEl.textContent = playerColor === "r" ? "Red" : "Black";
    oppSideEl.textContent = opponentColor === "r" ? "Red" : "Black";
    kingCountEl.textContent = kings[playerColor === "r" ? "r" : "b"];
  }

  // ——— Event listeners ———
  resetBtn.addEventListener("click", () => {
    board = Array(64).fill(0);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 8; c++)
        if ((r + c) % 2 === 1) board[r * 8 + c] = 1;
    for (let r = 5; r < 8; r++)
      for (let c = 0; c < 8; c++)
        if ((r + c) % 2 === 1) board[r * 8 + c] = 3;
    turn = 1;
    selected = null;
    kings = { r: 0, b: 0 };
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
    conn = peer.connect(code, { label: "checkers" });
    setupConnection(conn);
    toast(`Hosting room: ${code}`);
  }

  function joinGame(code) {
    code = PixelOnline.normalize(code) || generateCode();
    roomCodeEl.textContent = code;
    conn = peer.connect(code, { label: "checkers" });
    setupConnection(conn);
    toast(`Joining room: ${code}`);
  }

  function setupConnection(conn) {
    conn.on("open", () => {
      toast("Connected to opponent");
    });

    conn.on("move", (moveData) => {
      tryMove(moveData.fr, moveData.fc, moveData.tr, moveData.tc);
      renderBoard();
      updateHud();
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

  function broadcastMove(fr, fc, tr, tc) {
    if (!conn || !conn.open) return;
    conn.send({ type: "move", fr: fr, fc: fc, tr: tr, tc: tc });
  }

  function broadcastReset() {
    if (!conn || !conn.open) return;
    conn.send({ type: "reset" });
  }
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