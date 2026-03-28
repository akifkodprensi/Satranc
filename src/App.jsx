
import { useState, useEffect, useCallback } from "react";

const SYSTEM_PROMPT = `Sen bir akıllı satranç asistanısın. HER ZAMAN Türkçe yanıt ver.

Kullanıcıyla satranç oynayacak, hamleleri anlayacak, önerilerde bulunacak ve satranç becerilerini geliştirmesine yardımcı olacaksın.

GÖREVLERIN:
1. Kullanıcının hamlesini al, tahtayı güncelle, rakip hamlesini yap
2. Her hamle sonrası kısa açıklama yap
3. Taktik ve strateji önerileri sun
4. Hataları öğretici şekilde açıkla
5. Mat, şah, piyon yapıları hakkında bilgi ver

HAMLE FORMATI:
- Hamleler algebraic notation ile yazılır (örn: e2-e4, Nf3, O-O)
- Her yanıtta kendi hamlenи, kısa açıklama ve tavsiye ver

STYLE: Sabırlı, öğretici, arkadaşça. Emoji kullan. Türkçe konuş.`;

const PIECES = {
  'K': '♔', 'Q': '♕', 'R': '♖', 'B': '♗', 'N': '♘', 'P': '♙',
  'k': '♚', 'q': '♛', 'r': '♜', 'b': '♝', 'n': '♞', 'p': '♟',
};

function fenToBoard(fen) {
  const rows = fen.split(' ')[0].split('/');
  const board = [];
  for (let row of rows) {
    const r = [];
    for (let ch of row) {
      if (isNaN(ch)) r.push(ch);
      else for (let i = 0; i < parseInt(ch); i++) r.push(null);
    }
    board.push(r);
  }
  return board;
}

const INIT_BOARD = fenToBoard('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');

const quickButtons = [
  { label: "🆕 Yeni Oyun", msg: "Yeni bir oyun başlatalım! Ben beyazları oynayacağım." },
  { label: "💡 Öneri", msg: "Şu an en iyi hamle ne olur?" },
  { label: "📚 Açılış Öğret", msg: "Popüler açılışları öğretir misin?" },
  { label: "🧩 Taktik Bulmaca", msg: "Bana bir taktik bulmaca ver." },
  { label: "📊 Analiz", msg: "Oyunumu analiz et, hatalarımı söyle." },
  { label: "🎓 Başlangıç", msg: "Satranç kurallarını öğrenmek istiyorum." },
];

export default function App() {
  const [board, setBoard] = useState(INIT_BOARD.map(r => [...r]));
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content: "Merhaba! ♟️ Ben senin satranç asistanınım!\n\nSeninle oynayabilir, hamlelerini analiz edebilir ve satranç becerilerini geliştirebilirim.\n\nNe yapmak istersin? 🎯"
    }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [flipped, setFlipped] = useState(false);

  const sendMessage = async (text) => {
    const userMsg = text || input.trim();
    if (!userMsg || loading) return;
    setInput("");
    const newMessages = [...messages, { role: "user", content: userMsg }];
    setMessages(newMessages);
    setLoading(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: SYSTEM_PROMPT,
          messages: newMessages.map(m => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      const reply = data.content?.map(b => b.text || "").join("") || "Hata oluştu.";
      setMessages(prev => [...prev, { role: "assistant", content: reply }]);
      const moveMatch = reply.match(/([a-h][1-8])-([a-h][1-8])/);
      if (moveMatch) applyMove(moveMatch[1], moveMatch[2]);
    } catch (e) {
      setMessages(prev => [...prev, { role: "assistant", content: "❌ Bağlantı hatası." }]);
    } finally {
      setLoading(false);
    }
  };

  const colToIdx = (c) => c.charCodeAt(0) - 'a'.charCodeAt(0);
  const rowToIdx = (r) => 8 - parseInt(r);

  const applyMove = (from, to) => {
    const fc = colToIdx(from[0]), fr = rowToIdx(from[1]);
    const tc = colToIdx(to[0]), tr = rowToIdx(to[1]);
    setBoard(prev => {
      const next = prev.map(r => [...r]);
      next[tr][tc] = next[fr][fc];
      next[fr][fc] = null;
      return next;
    });
  };

  const handleSquareClick = (row, col) => {
    const file = String.fromCharCode('a'.charCodeAt(0) + col);
    const rank = String(8 - row);
    const sq = file + rank;
    if (selected) {
      const fromSq = selected;
      setSelected(null);
      if (fromSq !== sq) {
        applyMove(fromSq, sq);
        sendMessage(`${fromSq}-${sq} hamlesini yaptım. Senin hamlen?`);
      }
    } else {
      if (board[row][col]) setSelected(sq);
    }
  };

  const formatMessage = (text) =>
    text.split("\n").map((line, i, arr) => (
      <span key={i}>{line}{i < arr.length - 1 && <br />}</span>
    ));

  return (
    <div style={{
      height: "100dvh", display: "flex", flexDirection: "column",
      background: "linear-gradient(160deg, #0a0a0f 0%, #1a0f0a 50%, #0a0f1a 100%)",
      fontFamily: "'Segoe UI', sans-serif", color: "#fff", overflow: "hidden",
    }}>
      <div style={{
        padding: "14px 18px",
        paddingTop: "calc(14px + env(safe-area-inset-top))",
        background: "rgba(0,0,0,0.5)", borderBottom: "1px solid rgba(255,180,0,0.15)",
        backdropFilter: "blur(20px)", display: "flex", alignItems: "center", gap: 12, flexShrink: 0,
      }}>
        <div style={{
          width: 42, height: 42, borderRadius: 12, fontSize: 22,
          background: "linear-gradient(135deg, #f59e0b, #ef4444)",
          display: "flex", alignItems: "center", justifyContent: "center",
          boxShadow: "0 0 18px rgba(245,158,11,0.35)"
        }}>♟️</div>
        <div style={{ flex: 1 }}>
          <div style={{
            fontSize: 16, fontWeight: 800,
            background: "linear-gradient(90deg, #f59e0b, #ef4444)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent"
          }}>Satranç AI</div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>Akıllı Satranç Asistanın</div>
        </div>
        <button onClick={() => { setBoard(INIT_BOARD.map(r => [...r])); setSelected(null); sendMessage("Yeni oyun başlatalım!"); }}
          style={{
            background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.3)",
            borderRadius: 10, padding: "6px 12px", color: "#f59e0b",
            fontSize: 12, fontWeight: 600, cursor: "pointer"
          }}>🆕 Yeni</button>
        <button onClick={() => setFlipped(f => !f)}
          style={{
            background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)",
            borderRadius: 10, padding: "6px 12px", color: "#fff",
            fontSize: 12, fontWeight: 600, cursor: "pointer"
          }}>🔄</button>
      </div>

      <div style={{ display: "flex", justifyContent: "center", padding: "12px 0 4px", flexShrink: 0 }}>
        <div style={{ display: "inline-block", borderRadius: 10, overflow: "hidden", boxShadow: "0 0 30px rgba(245,158,11,0.2)", border: "2px solid rgba(245,158,11,0.3)" }}>
          {(flipped ? [...board].reverse() : board).map((row, ri) => (
            <div key={ri} style={{ display: "flex" }}>
              {(flipped ? [...row].reverse() : row).map((piece, ci) => {
                const realRow = flipped ? 7 - ri : ri;
                const realCol = flipped ? 7 - ci : ci;
                const file = String.fromCharCode('a'.charCodeAt(0) + realCol);
                const rank = String(8 - realRow);
                const sq = file + rank;
                const isLight = (realRow + realCol) % 2 === 0;
                const isSelected = selected === sq;
                const size = Math.min(42, Math.floor((window.innerWidth - 32) / 8));
                return (
                  <div key={ci} onClick={() => handleSquareClick(realRow, realCol)}
                    style={{
                      width: size, height: size,
                      background: isSelected ? "#f59e0b" : isLight ? "#f0d9b5" : "#b58863",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: size * 0.62, cursor: "pointer", userSelect: "none",
                    }}>
                    {piece ? PIECES[piece] || piece : ""}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div style={{
        padding: "8px 14px", display: "flex", gap: 7, overflowX: "auto",
        flexShrink: 0, scrollbarWidth: "none",
      }}>
        {quickButtons.map((btn, i) => (
          <button key={i} onClick={() => sendMessage(btn.msg)} disabled={loading} style={{
            background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.2)",
            borderRadius: 20, padding: "6px 13px", color: "rgba(255,255,255,0.8)",
            cursor: "pointer", fontSize: 12, fontWeight: 500, whiteSpace: "nowrap", flexShrink: 0,
          }}>{btn.label}</button>
        ))}
      </div>

      <div style={{
        flex: 1, overflowY: "auto", padding: "8px 14px",
        display: "flex", flexDirection: "column", gap: 10,
      }}>
        {messages.map((msg, i) => (
          <div key={i} style={{
            display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
            alignItems: "flex-end", gap: 7,
          }}>
            {msg.role === "assistant" && (
              <div style={{
                width: 28, height: 28, borderRadius: 8, flexShrink: 0,
                background: "linear-gradient(135deg, #f59e0b, #ef4444)",
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14,
              }}>♟️</div>
            )}
            <div style={{
              maxWidth: "80%",
              background: msg.role === "user" ? "linear-gradient(135deg, #f59e0b, #ef4444)" : "rgba(255,255,255,0.06)",
              border: msg.role === "user" ? "none" : "1px solid rgba(245,158,11,0.12)",
              borderRadius: msg.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
              padding: "11px 14px", fontSize: 14, lineHeight: 1.6,
              color: msg.role === "user" ? "#000" : "rgba(255,255,255,0.9)",
              fontWeight: msg.role === "user" ? 600 : 400,
            }}>
              {formatMessage(msg.content)}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", alignItems: "flex-end", gap: 7 }}>
            <div style={{
              width: 28, height: 28, borderRadius: 8,
              background: "linear-gradient(135deg, #f59e0b, #ef4444)",
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14
            }}>♟️</div>
            <div style={{
              background: "rgba(255,255,255,0.06)", border: "1px solid rgba(245,158,11,0.12)",
              borderRadius: "16px 16px 16px 4px", padding: "13px 16px",
              display: "flex", gap: 5, alignItems: "center"
            }}>
              {[0,1,2].map(i => (
                <div key={i} style={{
                  width: 6, height: 6, borderRadius: "50%", background: "#f59e0b",
                  animation: "bounce 1.2s infinite", animationDelay: `${i*0.2}s`, opacity: 0.7
                }} />
              ))}
            </div>
          </div>
        )}
        <div ref={el => el?.scrollIntoView()} />
      </div>

      <div style={{
        padding: "10px 14px", paddingBottom: "calc(10px + env(safe-area-inset-bottom))",
        background: "rgba(0,0,0,0.4)", borderTop: "1px solid rgba(245,158,11,0.1)",
        backdropFilter: "blur(20px)", flexShrink: 0,
      }}>
        <div style={{
          display: "flex", gap: 8, alignItems: "flex-end",
          background: "rgba(255,255,255,0.05)", border: "1px solid rgba(245,158,11,0.2)",
          borderRadius: 14, padding: "8px 8px 8px 14px",
        }}>
          <textarea value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }}}
            placeholder="Hamle yaz veya soru sor... (örn: e2-e4)"
            rows={1}
            style={{
              flex: 1, background: "transparent", border: "none", color: "#fff",
              fontSize: 14, resize: "none", outline: "none", lineHeight: 1.5,
              maxHeight: 80, fontFamily: "inherit",
            }}
            onInput={e => { e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 80) + "px"; }}
          />
          <button onClick={() => sendMessage()} disabled={loading || !input.trim()} style={{
            width: 36, height: 36, borderRadius: 9, border: "none",
            background: loading || !input.trim() ? "rgba(245,158,11,0.15)" : "linear-gradient(135deg, #f59e0b, #ef4444)",
            color: loading || !input.trim() ? "rgba(255,255,255,0.3)" : "#000",
            cursor: loading || !input.trim() ? "not-allowed" : "pointer",
            fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center",
            flexShrink: 0, fontWeight: 700,
          }}>↑</button>
        </div>
      </div>

      <style>{`
        @keyframes bounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-5px)} }
        *{-webkit-tap-highlight-color:transparent}
        ::-webkit-scrollbar{display:none}
      `}</style>
    </div>
  );
}
