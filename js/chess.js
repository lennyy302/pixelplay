/* PixelPlay — Chess */
(function () {
  "use strict";

  // ——— DOM ———
  const boardEl = document.getElementById("board");
  const piecesEl = document.getElementById("pieces");
  const modeSel = document.getElementById("mode");
  const playerSideEl = document.getElementById("playerSide");
  const cpuSideEl = document.getElementById("cpuSide");
  const moveCountEl = document.getElementById("moveCount");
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
  let board = [ // rank 8..1, white perspective
    "r", "n", "b", "q", "k", "b", "n", "r",
    "p", "p", "p", "p", "p", "p", "p", "p",
    null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null,
    "P", "P", "P", "P", "P", "P", "P", "P",
    "R", "N", "B", "Q", "K", "B", "N", "R"
  ];
  let turn = "w"; // "w" or "b"
  let selected = null; // {r, c}
  let moves = [];
  let gameMode = "local"; // "local", "cpu", "online"
  let playerColor = "w"; // "w" or "b"
  let opponentColor = "b";
  let moveCount = 0;
  let whiteName = "White";
  let blackName = "Black";

  // ——— Piece images ———
  const pieceSet = {
    w: { r: "♔", n: "♕", b: "♖", q: "♗", k: "♘", p: "♙" },
    b: { r: "♚", n: "♛", b: "♜", q: "♝", k: "♞", p: "♟️" }
  };

  // ——— CSS classes for pieces ———
  const pieceClasses = {
    w: "piece white",
    b: "piece black"
  };

  // ——— Initialise board ———
  function initBoard() {
    boardEl.innerHTML = "";
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = document.createElement("div");
        sq.className = "square";
        sq.dataset.r = r;
        sq.dataset.c = c;
        sq.style.background = (r + c) % 2 ? DARK : LIGHT;
        sq.addEventListener("click", () => onSquareClick(r, c));
        boardEl.appendChild(sq);
      }
    }
    updatePieces();
    updateHud();
  }

  function updatePieces() {
    piecesEl.innerHTML = "";
    for (let i = 0; i < 64; i++) {
      const piece = board[i];
      if (!piece) continue;
      const type = piece.toLowerCase();
      const color = piece === piece.type ? piece.color : piece.substring(0, 1);
      // Use unicode characters for pieces
      const ch = pieceSet[color === "w" ? "w" : "b"][type];
      const el = document.createElement("div");
      el.className = pieceClasses[color];
      el.textContent = ch;
      el.dataset.r = Math.floor(i / 8);
      el.dataset.c = i % 8;
      el.dataset.piece = piece;
      el.draggable = true;
      el.addEventListener("dragstart", onDragStart);
      el.addEventListener("dragend", onDragEnd);
      piecesEl.appendChild(el);
    }
  }

  // Actually, let's use a simpler approach: draw pieces on the board canvas
  // Actually, let's just use HTML squares with piece symbols - simpler and works

  // ——— Square click handler ———
  function onSquareClick(r, c) {
    if (gameMode === "online" && !isHost) return;

    const idx = r * 8 + c;
    const piece = board[idx];

    // Your own piece?
    if (piece && piece[0] !== playerColor) return;

    if (selected && selected.r === r && selected.c === c) {
      selected = null;
      updateSquares();
      return;
    }

    // Select piece or make move
    if (!selected && piece && piece[0] === playerColor) {
      selected = { r, c };
      updateSquares();
      return;
    }

    if (selected) {
      makeMove(selected.r, selected.c, r, c);
      broadcastMove(selected.r, selected.c, r, c);
      selected = null;
      updateSquares();
    }
  }

  function updateSquares() {
    document.querySelectorAll(".square").forEach(sq => {
      sq.classList.toggle("highlight", sq.dataset.r == selected?.r && sq.dataset.c == selected?.c);
    });
  }

  function makeMove(fr, fc, to, tc) {
    const piece = board[fr * 8 + fc];
    const captured = board[to * 8 + tc];
    board[to * 8 + tc] = piece;
    board[fr * 8 + fc] = null;

    // Simple move - no castling/enpassant/pawn promotion for now
    // Switch turn
    turn = turn === "w" ? "b" : "w";
    moveCount++;
    updateHud();

    // Check for basic game end (king capture)
    if (isKingInCheck(turn)) {
      showGameOver(turn === "w" ? "Black wins" : "White wins");
    }
  }

  function isKingInCheck(color) {
    // Find king
    let kingIdx = -1;
    for (let i = 0; i < 64; i++) {
      if (board[i] && board[i].toLowerCase() === "k" && board[i][0] === color) {
        kingIdx = i;
        break;
      }
    }
    if (kingIdx === -1) return false;

    // Check if any opponent piece can capture king
    const opponent = color === "w" ? "b" : "w";
    for (let i = 0; i < 64; i++) {
      const p = board[i];
      if (!p || p[0] !== opponent) continue;
      // Check all destination squares
      for (let d = 0; d < 64; d++) {
        if (canMove(i, d, board)) {
          const [r, c] = [i % 8, Math.floor(i / 8)];
          const [tr, tc] = [d % 8, Math.floor(d / 8)];
          if (tr * 8 + tc === kingIdx) return true;
        }
      }
    }
    return false;
  }

  function canMove(srcIdx, dstIdx, bd) {
    // Very basic - just check if destination is empty or has opponent
    const piece = bd[srcIdx];
    if (!piece) return false;
    const target = bd[dstIdx];
    if (target && target[0] === piece[0]) return false;
    return true;
  }

  function updateHud() {
    playerSideEl.textContent = playerColor.toUpperCase();
    cpuSideEl.textContent = opponentColor.toUpperCase();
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
    board = [ // reset starting position
      "r", "n", "b", "q", "k", "b", "n", "r",
      "p", "p", "p", "p", "p", "p", "p", "p",
      null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null, null,
      "P", "P", "P", "P", "P", "P", "P", "P",
      "R", "N", "B", "Q", "K", "B", "N", "R"
    ];
    turn = "w";
    selected = null;
    moves = [];
    moveCount = 0;
    updatePieces();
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
      if (conn) {
        try { conn.close(); } catch (e) {}
        conn = null;
      }
      isHost = false;
    }
  });

  hostBtn.addEventListener("click", () => hostGame());
  joinBtn.addEventListener("click", () => {
    const code = codeSelect.value || prompt("Enter room code:");
    if (!code) return;
    joinGame(code);
  });

  // ——— Online multiplayer (PeerJS) ———
  let peer = null;
  let isHost = false;
  let conn = null;

  function initOnline() {
    // Load PeerJS if not already loaded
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
    const codeEl = document.getElementById("roomCode");
    const code = codeEl.textContent && codeEl.textContent !== "---" ? codeEl.textContent : PixelOnline.makeCode();
    codeEl.textContent = code;

    const peerId = PixelOnline.codeId(code);
    peer = new Peer(peerId, { host: "peerjs.cloud", port: 443, secure: true });

    peer.on("open", (id) => {
      isHost = true;
      codeEl.textContent = id.substring(0, 8) + "-" + id.substring(8, 15) + "-" + id.substring(15);
      peer.on("connection", conn => onPeerConnect(conn));
    });

    peer.on("error", err => toast(`Peer error: ${err.message}`));

    peer.on("connection", conn => {
      // Already handled in onOpen, but also here for race conditions
      conn.on("move", (moveData) => {
        applyOpponentMove(moveData.from, moveData.to);
      });
      conn.on("reset", () => {
        resetBtn.click();
      });
      conn.on("disconnect", () => {
        toast("Opponent disconnected");
        gameMode = "local";
        onlinePanel.classList.add("hidden");
      });
    });
  }

  function hostGame() {
    const codeEl = document.getElementById("roomCode");
    const code = codeEl.textContent && codeEl.textContent !== "---" ? codeEl.textContent : PixelOnline.makeCode();
    codeEl.textContent = code;

    isHost = true;
    conn = peer.connect(code, { label: "chess" });
    setupConnection(conn);

    // Wait for connection to open, then notify
    conn.on("open", () => {
      toast(`Hosting room: ${code}`);
    });
  }

  function joinGame(code) {
    code = PixelOnline.normalize(code) || PixelOnline.makeCode();
    const codeEl = document.getElementById("roomCode");
    codeEl.textContent = code;

    conn = peer.connect(code, { label: "chess" });
    setupConnection(conn);

    conn.on("open", () => {
      toast(`Joining room: ${code}`);
    });
  }

  function setupConnection(conn) {
    conn.on("open", () => {
      toast("Connected to opponent");
    });

    conn.on("move", (moveData) => {
      applyOpponentMove(moveData.from, moveData.to);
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

  function applyOpponentMove(from, to) {
    const [fr, fc] = from;
    const [tr, tc] = to;
    makeMove(fr, fc, tr, tc);
    updateHud();
    // Switch turn after applying move
    turn = turn === "w" ? "b" : "w";
  }

  // Transmit own move to opponent
  function broadcastMove(fr, fc, tr, tc) {
    if (!conn || !conn.open) return;
    conn.send({ type: "move", from: [fr, fc], to: [tr, tc] });
  }

  function broadcastReset() {
    if (!conn || !conn.open) return;
    conn.send({ type: "reset" });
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