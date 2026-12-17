/* ============================================================
   PixelPlay — Shared online/multiplayer module (PeerJS)
   ============================================================ */

(function () {
  "use strict";

  // ——— Constants ———
  const WORD_LIST = [
    "dog", "cat", "pig", "bird", "fish", "tree",
    "sky", "star", "moon", "sun", "boat", "car",
    "bus", "home", "game", "play", "chess", "checkers"
  ];

  // ——— PixelOnline API —__
  window.PixelOnline = {
    // Generate a 3-word room code joined by hyphens
    makeCode() {
      const trio = WORD_LIST.sort(() => Math.random() - Math.random()).slice(0, 3);
      return trio.join("-");
    },

    // Normalize a room code (lowercase, trim, ensure 3 hyphen-separated words)
    normalize(code) {
      if (!code) return "";
      return code
        .toString()
        .trim()
        .toLowerCase()
        .split(/[\s\-]+/)
        .filter(w => w.length > 0)
        .slice(0, 3)
        .join("-");
    },

    // Derive a deterministic Peer ID from a room code hash
    codeId(code) {
      let hash = 0;
      const s = code.toString().toLowerCase().trim();
      for (let i = 0; i < s.length; i++) {
        hash = ((hash << 5) - hash + s.charCodeAt(i)) | 0;
      }
      return "pp-" + String(Math.abs(hash));
    }
  };
})();