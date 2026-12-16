/* PixelPlay — Hangman */
(function () {
  "use strict";

  // ——— DOM ———
  const boardEl = document.getElementById("board");
  const modeSel = document.getElementById("mode");
  const wordDisplay = document.getElementById("wordDisplay");
  const guessCountEl = document.getElementById("guessCount");
  const playerSideEl = document.getElementById("playerSide");
  const oppSideEl = document.getElementById("oppSide");
  const resetBtn = document.getElementById("resetBtn");
  const onlinePanel = document.getElementById("onlinePanel");
  const roomCodeEl = document.getElementById("roomCode");
  const codeSelect = document.getElementById("codeSelect");
  const hostBtn = document.getElementById("hostBtn");
  const joinBtn = document.getElementById("joinBtn");

  // ——— Word list ———
  const WORDS = [
    "apple", "basic", "cache", "dodge", "eager", "frown", "great", "hotel",
    "image", "judge", "knife", "lemon", "melon", "night", "olive", "panic",
    "queen", "radar", "storm", "train", "ultra", "violin", "water", "xenon",
    "yield", "zebra", "brave", "candy", "dragon", "eagle", "frost", "globe"
  ];

  // ——— Game state ———
  let secretWord = "";
  let displayedWord = [];
  let guessesLeft = 6;
    let redGuessesLeft = 6;
    let blueGuessesLeft = 6;
  let turn = "red"; // "red" or "blue"
  let gameMode = "local"; // "local", "online"
  let playerColor = "red";
  let opponentColor = "blue";
  let gameOver = false;

  // ——— Initialise ———
  function initGame() {
    secretWord = WORDS[Math.floor(Math.random() * WORDS.length)];
    displayedWord = Array(secretWord.length).fill("_");
    guessesLeft = 6;
    turn = "red";
    gameOver = false;
    renderBoard();
    updateHud();
    attachLetterButtons();
  }

  function renderBoard() {
    boardEl.innerHTML = "";
    // Display the word
    const wordEl = document.createElement("div");
    wordEl.className = "word-display";
    wordEl.textContent = displayedWord.join(" ");
    boardEl.appendChild(wordEl);

    // Display guesses
    const guessesEl = document.createElement("div");
    guessesEl.className = "guesses";
    guessesEl.textContent = `Guesses left: ${guessesLeft}`;
    boardEl.appendChild(guessesEl);

    // Hangman drawing parts
    const parts = ["head", "body", "left-arm", "right-arm", "left-leg", "right-leg"];
    const maxParts = 6 - guessesLeft;
    for (let i = 0; i < parts.length; i++) {
      const part = document.createElement("div");
      part.className = `hangman-part ${i < maxParts ? "shown" : "hidden"}`;
      part.textContent = ["○", "|", "/", "/", "/", "\\"][i];
      boardEl.appendChild(part);
    }
  }

  function updateHud() {
    playerSideEl.textContent = playerColor;
    oppSideEl.textContent = opponentColor;
    guessCountEl.textContent = guessesLeft;
    wordDisplay.textContent = displayedWord.join(" ");
  }

  function attachLetterButtons() {
    // Create alphabet buttons
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const container = document.createElement("div");
    container.className = "letter-buttons";

    for (let i = 0; i < letters.length; i++) {
      const btn = document.createElement("button");
      btn.className = "letter-btn";
      btn.textContent = letters[i];
      btn.dataset.letter = letters[i];
      btn.addEventListener("click", () => onLetterClick(letters[i]));
      container.appendChild(btn);
    }

    // Replace board content with letters
    boardEl.innerHTML = "";
    boardEl.appendChild(container);
  }

  function onLetterClick(letter) {
    if (gameOver) return;

    let correct = false;
    for (let i = 0; i < secretWord.length; i++) {
      if (secretWord[i] === letter) {
        displayedWord[i] = letter;
        correct = true;
      }
    }

    if (!correct) {
      guessesLeft--;
    }

    // Check win/loss
    if (displayedWord.join("") === secretWord) {
      gameOver = true;
      showGameOver(`You win! The word was "${secretWord}".`);
    } else if (guessesLeft <= 0) {
      gameOver = true;
      showGameOver(`You lose! The word was "${secretWord}".`);
    }

    renderBoard();
    updateHud();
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
    initGame();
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
    conn.on("guess", (letter) => {
      onLetterClick(letter);
    });
    conn.on("reset", () => {
      initGame();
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
  initGame();
})();