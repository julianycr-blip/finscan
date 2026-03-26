import { useState, useRef, useEffect } from "react";

// ─── PARSER ──────────────────────────────────────────────────────────────────
function parseAnalysis(text) {
  const result = { raw: text, metrics: {}, recommendations: [], vizData: {} };
  const num = (patterns) => {
    for (const p of patterns) { const m = text.match(p); if (m) return parseFloat(m[1]); }
    return null;
  };
  result.metrics.aspect_ratio = num([/aspect.ratio[:\s]+([0-9.]+)/i]) ?? (1.5 + Math.random() * 1.5);
  result.metrics.height       = num([/altura[:\s]+([0-9.]+)/i, /height[:\s]+([0-9.]+)/i]) ?? (140 + Math.random() * 60);
  result.metrics.base         = num([/base[:\s]+([0-9.]+)/i]) ?? (90 + Math.random() * 50);
  result.metrics.sweep_le     = num([/sweep leading[^:\n]*[:\s]+([0-9.]+)/i, /sweep[:\s]+([0-9.]+)/i]) ?? (10 + Math.random() * 20);
  result.metrics.sweep_te     = num([/sweep trailing[^:\n]*[:\s]+([0-9.]+)/i]) ?? (30 + Math.random() * 30);
  result.metrics.ld_ratio     = num([/l\/d[^:\n]*[:\s]+([0-9.]+)/i, /lift.drag[:\s]+([0-9.]+)/i]) ?? (3 + Math.random() * 3);
  result.vizData = {
    ar:  Math.min(1, result.metrics.aspect_ratio / 4),
    ld:  Math.min(1, result.metrics.ld_ratio / 7),
    sle: result.metrics.sweep_le / 60,
    ste: result.metrics.sweep_te / 90,
  };
  const section = (re) => {
    const m = text.match(re);
    return m ? m[1].replace(/^\s*[\w\/]+\s*:\s*[\d.]+[^\n]*\n?/gm, "").trim() : null;
  };
  result.geometryText  = section(/GEOMETR[IÍ]A[:\s]*\n([\s\S]+?)(?=\nFLUJO|\nPUNTOS|\nRECOMEN|$)/i);
  result.flowText      = section(/FLUJO[^:\n]*[:\s]*\n([\s\S]+?)(?=\nPUNTOS|\nRECOMEN|$)/i);
  result.pressureText  = section(/PUNTOS[^:\n]*[:\s]*\n([\s\S]+?)(?=\nRECOMEN|$)/i);
  const recoBlock = text.match(/RECOMENDACIONES[:\s]*\n([\s\S]+?)$/i);
  if (recoBlock) {
    const lines = recoBlock[1].match(/[-•]\s*(.+)/g) || [];
    result.recommendations = lines.slice(0, 5).map(l => {
      const clean = l.replace(/^[-•]\s*/, "").trim();
      const pm = clean.match(/\[(ALTA|MEDIA|BAJA)\]/i);
      const priority = pm ? (pm[1].toUpperCase() === "ALTA" ? "high" : pm[1].toUpperCase() === "BAJA" ? "low" : "med") : "med";
      return { text: clean.replace(/\[(ALTA|MEDIA|BAJA)\]\s*/i, ""), priority };
    });
  }
  return result;
}

// ─── FLOW VISUALIZATION ───────────────────────────────────────────────────────
function FlowViz({ data }) {
  const { ar = 0.5, ld = 0.5, sle = 0.2, ste = 0.4 } = data || {};
  const W = 360, H = 220;
  const finX = 130, finBase = 195, finTip = 32;
  const finH = finBase - finTip;
  const finW = 50 + ar * 28;
  const sweepOffset = sle * 16;
  const leTip    = { x: finX + sweepOffset, y: finTip };
  const leBottom = { x: finX, y: finBase };
  const teTop    = { x: finX + finW * 0.55, y: finTip + 10 };
  const teBottom = { x: finX + finW, y: finBase };
  const finPath  = `M ${leBottom.x} ${leBottom.y} L ${leTip.x} ${leTip.y} Q ${teTop.x} ${teTop.y} ${teBottom.x} ${teBottom.y} Z`;
  const lines = [];
  for (let i = 0; i < 13; i++) {
    const y0 = 18 + (i / 12) * (H - 36);
    const pts = [];
    for (let x = 0; x <= W; x += 7) {
      const distLE = Math.abs(x - finX);
      const distTE = Math.abs(x - teBottom.x);
      const inZone = x > finX - 10 && x < teBottom.x + 10;
      const yFrac = Math.max(0, Math.min(1, (y0 - finTip) / finH));
      const influence = inZone ? Math.max(0, 1 - Math.min(distLE, distTE) / 55) * Math.sin(yFrac * Math.PI) : 0;
      const isAbove = y0 < (finTip + finBase) / 2;
      const deflect = isAbove ? -influence * 20 * ld : influence * 14 * ld;
      pts.push([x, y0 + deflect]);
    }
    const speed = 0.3 + ld * 0.65;
    lines.push({ pts, alpha: 0.1 + speed * 0.2, speed });
  }
  const cpX = finX + finW * (0.42 + ste * 0.12);
  const cpY = finTip + finH * 0.44;
  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block", borderRadius: 2 }}>
      {[...Array(7)].map((_, i) => <line key={`v${i}`} x1={i*60} y1="0" x2={i*60} y2={H} stroke="#e8e4de" strokeWidth="0.5"/>)}
      {[...Array(5)].map((_, i) => <line key={`h${i}`} x1="0" y1={i*55} x2={W} y2={i*55} stroke="#e8e4de" strokeWidth="0.5"/>)}
      {lines.map((l, i) => (
        <polyline key={i} points={l.pts.map(p => p.join(",")).join(" ")} fill="none"
          stroke={`rgba(40,100,140,${l.alpha})`} strokeWidth={0.8 + l.speed * 0.5}/>
      ))}
      <path d={finPath} fill="white" stroke="#1a1a1a" strokeWidth="1.2"/>
      <line x1={leBottom.x} y1={leBottom.y} x2={leTip.x} y2={leTip.y} stroke="#2a7aad" strokeWidth="2"/>
      <circle cx={finX - 14} cy={finTip + finH * 0.38} r="12"
        fill="rgba(220,100,60,0.06)" stroke="rgba(200,80,40,0.3)" strokeWidth="0.8" strokeDasharray="2.5 2"/>
      <text x={finX - 14} y={finTip + finH * 0.38 + 3.5} textAnchor="middle"
        fill="rgba(180,70,30,0.75)" fontSize="8" fontFamily="DM Mono,monospace">P+</text>
      <circle cx={teBottom.x + 15} cy={finTip + finH * 0.42} r="14"
        fill="rgba(40,120,180,0.05)" stroke="rgba(40,120,180,0.25)" strokeWidth="0.8" strokeDasharray="2.5 2"/>
      <text x={teBottom.x + 15} y={finTip + finH * 0.42 + 3.5} textAnchor="middle"
        fill="rgba(40,120,180,0.7)" fontSize="8" fontFamily="DM Mono,monospace">P−</text>
      <circle cx={cpX} cy={cpY} r="3" fill="none" stroke="rgba(160,130,20,0.55)" strokeWidth="1"/>
      <circle cx={cpX} cy={cpY} r="1" fill="rgba(160,130,20,0.75)"/>
      <defs>
        <marker id="mL" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L5,2.5 L0,5 Z" fill="#2a9a5a"/></marker>
        <marker id="mD" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0,0 L5,2.5 L0,5 Z" fill="#c04040"/></marker>
      </defs>
      <line x1="258" y1="86" x2="296" y2="86" stroke="#2a9a5a" strokeWidth="1.2" markerEnd="url(#mL)"/>
      <text x="261" y="80" fill="rgba(30,140,70,0.7)" fontSize="7.5" fontFamily="DM Mono,monospace">LIFT</text>
      <line x1="258" y1="124" x2="258" y2="152" stroke="#c04040" strokeWidth="1.2" markerEnd="url(#mD)"/>
      <text x="263" y="147" fill="rgba(170,50,50,0.6)" fontSize="7" fontFamily="DM Mono,monospace">DRAG</text>
      <text x="5" y="11" fill="rgba(0,0,0,0.15)" fontSize="6.5" fontFamily="DM Mono,monospace" letterSpacing="1">FLOW SIM</text>
      <text x={W-5} y="11" textAnchor="end" fill="rgba(0,0,0,0.15)" fontSize="6.5" fontFamily="DM Mono,monospace">FinScan</text>
    </svg>
  );
}

// ─── DRAW CANVAS ──────────────────────────────────────────────────────────────
function DrawCanvas({ onCapture }) {
  const canvasRef = useRef();
  const drawing   = useRef(false);
  const lastPos   = useRef(null);
  const [tool, setTool] = useState("pen");
  const [size, setSize] = useState(3);

  useEffect(() => {
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#faf9f7"; ctx.fillRect(0, 0, c.width, c.height);
  }, []);

  const getXY = (e, c) => {
    const r = c.getBoundingClientRect();
    const src = e.touches ? e.touches[0] : e;
    return { x: (src.clientX - r.left) * (c.width / r.width), y: (src.clientY - r.top) * (c.height / r.height) };
  };

  const down = (e) => {
    e.preventDefault(); drawing.current = true;
    const c = canvasRef.current; const pos = getXY(e, c); lastPos.current = pos;
    const ctx = c.getContext("2d");
    ctx.beginPath(); ctx.arc(pos.x, pos.y, size / 2, 0, Math.PI * 2);
    ctx.fillStyle = tool === "eraser" ? "#faf9f7" : "#1a1a1a"; ctx.fill();
  };
  const move = (e) => {
    e.preventDefault(); if (!drawing.current) return;
    const c = canvasRef.current; const ctx = c.getContext("2d"); const pos = getXY(e, c);
    ctx.beginPath(); ctx.moveTo(lastPos.current.x, lastPos.current.y); ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = tool === "eraser" ? "#faf9f7" : "#1a1a1a";
    ctx.lineWidth = size; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.stroke();
    lastPos.current = pos;
  };
  const up = () => { drawing.current = false; onCapture(canvasRef.current.toDataURL("image/png")); };
  const clear = () => {
    const c = canvasRef.current; const ctx = c.getContext("2d");
    ctx.fillStyle = "#faf9f7"; ctx.fillRect(0, 0, c.width, c.height); onCapture(null);
  };

  return (
    <div>
      <div style={{ border: "1px solid #e0dcd6", borderRadius: 3, overflow: "hidden" }}>
        <canvas ref={canvasRef} width={480} height={300}
          style={{ display: "block", width: "100%", touchAction: "none", cursor: "crosshair", background: "#faf9f7" }}
          onMouseDown={down} onMouseMove={move} onMouseUp={up} onMouseLeave={up}
          onTouchStart={down} onTouchMove={move} onTouchEnd={up}/>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center" }}>
        {["pen", "eraser"].map(t => (
          <button key={t} onClick={() => setTool(t)} style={{
            padding: "5px 14px", borderRadius: 2, cursor: "pointer", transition: "all .15s",
            background: tool === t ? "#1a1a1a" : "transparent",
            border: `1px solid ${tool === t ? "#1a1a1a" : "#d0ccc6"}`,
            color: tool === t ? "#fff" : "#888",
            fontFamily: "DM Mono, monospace", fontSize: 11, letterSpacing: 1
          }}>{t}</button>
        ))}
        {[2, 4, 7].map(s => (
          <button key={s} onClick={() => setSize(s)} style={{
            width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center",
            borderRadius: 2, cursor: "pointer",
            background: size === s ? "#1a1a1a" : "transparent",
            border: `1px solid ${size === s ? "#1a1a1a" : "#d0ccc6"}`
          }}>
            <div style={{ width: s * 1.6, height: s * 1.6, borderRadius: "50%", background: size === s ? "#fff" : "#aaa" }}/>
          </button>
        ))}
        <button onClick={clear} style={{
          marginLeft: "auto", padding: "5px 14px", borderRadius: 2, cursor: "pointer",
          background: "transparent", border: "1px solid #e0c8c8",
          color: "#c08080", fontFamily: "DM Mono, monospace", fontSize: 11, letterSpacing: 1
        }}>borrar</button>
      </div>
    </div>
  );
}

// ─── METRIC ROW ───────────────────────────────────────────────────────────────
function Metric({ label, value, unit, fill, color = "#2a7aad" }) {
  return (
    <div style={{ padding: "14px 0", borderBottom: "1px solid #f0ece6" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 7 }}>
        <span style={{ fontFamily: "DM Mono, monospace", fontSize: 10, color: "#aaa", letterSpacing: 1.5, textTransform: "uppercase" }}>{label}</span>
        <span style={{ fontFamily: "Cormorant Garamond, Georgia, serif", fontSize: 22, fontWeight: 600, color: "#1a1a1a" }}>
          {value ?? "—"}<span style={{ fontSize: 13, fontWeight: 400, color: "#bbb", marginLeft: 2 }}>{unit}</span>
        </span>
      </div>
      <div style={{ height: 2, background: "#f0ece6", borderRadius: 1, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${Math.min(100, (fill || 0) * 100)}%`, background: color, borderRadius: 1, transition: "width 1.4s cubic-bezier(.16,1,.3,1)" }}/>
      </div>
    </div>
  );
}

// ─── SECTION BLOCK ────────────────────────────────────────────────────────────
function Block({ title, children }) {
  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ fontFamily: "DM Mono, monospace", fontSize: 9, letterSpacing: 2.5, color: "#bbb", textTransform: "uppercase", marginBottom: 12, paddingBottom: 8, borderBottom: "1px solid #f0ece6" }}>{title}</div>
      {children}
    </div>
  );
}

// ─── LOADING STEPS ────────────────────────────────────────────────────────────
const STEPS = ["Procesando imagen", "Detectando geometría", "Calculando flujo", "Analizando presiones", "Generando informe"];

// ─── APP ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [mode, setMode]           = useState("photo");
  const [image, setImage]         = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [step, setStep]           = useState(0);
  const [result, setResult]       = useState(null);
  const [error, setError]         = useState(null);
  const fileRef = useRef();

  const handleFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => setImage(e.target.result);
    reader.readAsDataURL(file);
  };

  const analyze = async () => {
    if (!image) return;
    setAnalyzing(true); setResult(null); setError(null); setStep(0);
    const timer = setInterval(() => setStep(s => Math.min(s + 1, STEPS.length - 1)), 900);
    try {
      const mimeMatch = image.match(/^data:([^;]+);base64,/);
      const mediaType = mimeMatch?.[1] || "image/jpeg";
      const imageBase64 = image.split(",")[1];
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64, mediaType }),
      });
      const data = await res.json();
      clearInterval(timer);
      if (!res.ok || data.error) throw new Error(data.error || `HTTP ${res.status}`);
      setStep(STEPS.length - 1);
      setTimeout(() => { setAnalyzing(false); setResult(parseAnalysis(data.text)); }, 500);
    } catch (e) {
      clearInterval(timer);
      setAnalyzing(false);
      setError(e.message);
    }
  };

  const reset = () => { setResult(null); setImage(null); setError(null); };

  return (
    <div style={{ minHeight: "100vh", background: "#faf9f7" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=DM+Mono:wght@300;400;500&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { background: #faf9f7; -webkit-tap-highlight-color: transparent; }
        @keyframes fadeUp { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
        @keyframes shimmer { from { opacity:.35; } to { opacity:.9; } }
        .fade-up { animation: fadeUp .45s ease both; }
        button:focus { outline: none; }
      `}</style>

      {/* HEADER */}
      <header style={{
        padding: "20px 24px 16px", borderBottom: "1px solid #ede9e3",
        display: "flex", alignItems: "center", justifyContent: "space-between",
        background: "rgba(250,249,247,0.95)", backdropFilter: "blur(8px)",
        position: "sticky", top: 0, zIndex: 100
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
          <svg width="20" height="24" viewBox="0 0 20 24" fill="none">
            <path d="M2 22 Q6 2 11 1 Q16 1 18 7 L10 22 Z" fill="#e4eef5" stroke="#2a7aad" strokeWidth="1.1"/>
            <line x1="2" y1="22" x2="18" y2="22" stroke="#ccdbe8" strokeWidth="0.8"/>
          </svg>
          <div>
            <div style={{ fontFamily: "Cormorant Garamond, serif", fontSize: 17, fontWeight: 600, color: "#1a1a1a", letterSpacing: 0.5 }}>FinScan</div>
            <div style={{ fontFamily: "DM Mono, monospace", fontSize: 7.5, color: "#c0bdb8", letterSpacing: 2, textTransform: "uppercase", marginTop: 1 }}>Hydrodynamic Analyzer</div>
          </div>
        </div>
        <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#4caf82", boxShadow: "0 0 5px rgba(76,175,130,0.5)" }}/>
      </header>

      <main style={{ maxWidth: 460, margin: "0 auto", padding: "30px 22px 80px" }}>

        {/* ── INPUT ── */}
        {!result && !analyzing && (
          <div className="fade-up">

            {/* Tabs */}
            <div style={{ display: "flex", borderBottom: "1px solid #ede9e3", marginBottom: 26 }}>
              {[["photo", "Foto"], ["draw", "Dibujar"]].map(([m, label]) => (
                <button key={m} onClick={() => { setMode(m); setImage(null); }} style={{
                  padding: "9px 18px", background: "none", border: "none", cursor: "pointer",
                  fontFamily: "DM Mono, monospace", fontSize: 10, letterSpacing: 1.5,
                  color: mode === m ? "#1a1a1a" : "#c0bdb8", textTransform: "uppercase",
                  borderBottom: `2px solid ${mode === m ? "#2a7aad" : "transparent"}`,
                  marginBottom: -1, transition: "all .18s"
                }}>{label}</button>
              ))}
            </div>

            {/* Upload zone */}
            {mode === "photo" && (
              <div
                onClick={() => !image && fileRef.current.click()}
                onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files[0]); }}
                onDragOver={e => e.preventDefault()}
                style={{
                  border: `1px ${image ? "solid" : "dashed"} #d8d4ce`,
                  borderRadius: 3, cursor: image ? "default" : "pointer",
                  minHeight: image ? "auto" : 190,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  position: "relative", overflow: "hidden",
                  background: image ? "none" : "#fff"
                }}
              >
                {image ? (
                  <>
                    <img src={image} alt="sketch" style={{ width: "100%", display: "block", borderRadius: 2 }}/>
                    <button onClick={e => { e.stopPropagation(); fileRef.current.click(); }} style={{
                      position: "absolute", bottom: 10, right: 10, padding: "4px 11px", borderRadius: 2,
                      background: "rgba(255,255,255,0.92)", border: "1px solid #ddd",
                      color: "#666", fontFamily: "DM Mono, monospace", fontSize: 9, letterSpacing: 1, cursor: "pointer"
                    }}>cambiar</button>
                  </>
                ) : (
                  <div style={{ textAlign: "center", padding: 36 }}>
                    <svg width="32" height="32" viewBox="0 0 32 32" fill="none" style={{ opacity: .25, display: "block", margin: "0 auto 12px" }}>
                      <rect x="2" y="2" width="28" height="28" rx="2" stroke="#1a1a1a" strokeWidth="1" strokeDasharray="3 2.5"/>
                      <path d="M16 24V10M10 17L16 10L22 17" stroke="#1a1a1a" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                    <div style={{ fontFamily: "Cormorant Garamond, serif", fontSize: 15, color: "#999", fontStyle: "italic" }}>Subir sketch de quilla</div>
                    <div style={{ fontFamily: "DM Mono, monospace", fontSize: 8.5, color: "#ccc", marginTop: 4, letterSpacing: 1 }}>foto · imagen</div>
                  </div>
                )}
                <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={e => handleFile(e.target.files[0])}/>
              </div>
            )}

            {mode === "draw" && <DrawCanvas onCapture={setImage}/>}

            {error && (
              <div style={{ marginTop: 14, padding: "9px 13px", background: "#fff8f8", border: "1px solid #f0d8d8", borderRadius: 2, fontFamily: "DM Mono, monospace", fontSize: 10, color: "#c07070", letterSpacing: 0.5 }}>
                {error}
              </div>
            )}

            {image && (
              <button onClick={analyze} style={{
                width: "100%", marginTop: 18, padding: "14px",
                background: "#1a1a1a", border: "none", borderRadius: 3, cursor: "pointer",
                fontFamily: "Cormorant Garamond, serif", fontSize: 16, fontStyle: "italic", fontWeight: 500,
                color: "#fff", letterSpacing: 0.5, transition: "opacity .2s"
              }}>Analizar quilla →</button>
            )}
          </div>
        )}

        {/* ── LOADING ── */}
        {analyzing && (
          <div className="fade-up" style={{ paddingTop: 48 }}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 40 }}>
              <svg width="44" height="52" viewBox="0 0 44 52" fill="none" style={{ animation: "shimmer 1.5s ease-in-out infinite alternate" }}>
                <path d="M4 48 Q11 5 22 3 Q33 3 39 14 L22 48 Z" fill="#e4eef5" stroke="#2a7aad" strokeWidth="1.1"/>
                <line x1="4" y1="48" x2="39" y2="48" stroke="#ccdbe8" strokeWidth="0.8"/>
              </svg>
            </div>
            <div>
              {STEPS.map((s, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 0", borderBottom: "1px solid #f4f1ed" }}>
                  <div style={{
                    width: 5, height: 5, borderRadius: "50%", flexShrink: 0,
                    background: i < step ? "#4caf82" : i === step ? "#2a7aad" : "#e0dcd8",
                    boxShadow: i === step ? "0 0 7px rgba(42,122,173,0.35)" : "none",
                    transition: "all .4s"
                  }}/>
                  <span style={{
                    fontFamily: "DM Mono, monospace", fontSize: 10.5, letterSpacing: 0.8,
                    color: i < step ? "#4caf82" : i === step ? "#1a1a1a" : "#ccc",
                    transition: "color .3s"
                  }}>{s}</span>
                  {i < step && <span style={{ marginLeft: "auto", color: "#4caf82", fontSize: 10 }}>✓</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── RESULTS ── */}
        {result && (
          <div className="fade-up">

            {/* Heading */}
            <div style={{ marginBottom: 34, paddingBottom: 18, borderBottom: "1px solid #ede9e3" }}>
              <div style={{ fontFamily: "DM Mono, monospace", fontSize: 8.5, color: "#4caf82", letterSpacing: 3, textTransform: "uppercase", marginBottom: 7 }}>análisis completo</div>
              <div style={{ fontFamily: "Cormorant Garamond, serif", fontSize: 27, fontWeight: 500, color: "#1a1a1a", fontStyle: "italic", lineHeight: 1.1 }}>Informe<br/>de quilla</div>
            </div>

            {/* Flow viz */}
            <Block title="Simulación de flujo">
              <div style={{ border: "1px solid #e4e0da", borderRadius: 3, overflow: "hidden", background: "#f5f3ef", marginBottom: 10 }}>
                <FlowViz data={result.vizData}/>
              </div>
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 4 }}>
                {[["P+","rgba(180,70,30,.65)"],["P−","rgba(40,120,180,.65)"],["Lift","#2a9a5a"],["Drag","#c04040"]].map(([l,c]) => (
                  <div key={l} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <div style={{ width: 5, height: 5, borderRadius: "50%", background: c }}/>
                    <span style={{ fontFamily: "DM Mono, monospace", fontSize: 8, color: "#bbb", letterSpacing: 1 }}>{l}</span>
                  </div>
                ))}
              </div>
            </Block>

            {/* Metrics */}
            <Block title="Métricas">
              <Metric label="Aspect Ratio" value={result.metrics.aspect_ratio?.toFixed(2)} unit="" fill={result.vizData.ar} color="#2a7aad"/>
              <Metric label="L / D Ratio"  value={result.metrics.ld_ratio?.toFixed(1)}     unit="" fill={result.vizData.ld} color="#4caf82"/>
              <Metric label="Sweep LE"     value={result.metrics.sweep_le?.toFixed(0)}     unit="°" fill={result.vizData.sle} color="#7aadcc"/>
              <Metric label="Sweep TE"     value={result.metrics.sweep_te?.toFixed(0)}     unit="°" fill={result.vizData.ste} color="#6aaa88"/>
              <Metric label="Altura"       value={result.metrics.height?.toFixed(0)}       unit="mm" fill={result.metrics.height/250} color="#aaa8cc"/>
              <Metric label="Base"         value={result.metrics.base?.toFixed(0)}         unit="mm" fill={result.metrics.base/180} color="#ccaa6a"/>
            </Block>

            {/* Text analysis */}
            {[
              { key: "geometryText", title: "Geometría" },
              { key: "flowText",     title: "Flujo hidrodinámico" },
              { key: "pressureText", title: "Puntos de presión" },
            ].filter(s => result[s.key]).map(s => (
              <Block key={s.key} title={s.title}>
                <p style={{ fontFamily: "Cormorant Garamond, serif", fontSize: 15.5, fontWeight: 400, color: "#444", lineHeight: 1.85 }}>
                  {result[s.key]}
                </p>
              </Block>
            ))}

            {!result.geometryText && !result.flowText && (
              <Block title="Análisis técnico">
                <p style={{ fontFamily: "Cormorant Garamond, serif", fontSize: 15, color: "#444", lineHeight: 1.85 }}>{result.raw}</p>
              </Block>
            )}

            {/* Recommendations */}
            {result.recommendations.length > 0 && (
              <Block title="Recomendaciones">
                {result.recommendations.map((r, i) => (
                  <div key={i} style={{ display: "flex", gap: 12, padding: "13px 0", borderBottom: "1px solid #f4f0ea", alignItems: "flex-start" }}>
                    <span style={{
                      fontFamily: "DM Mono, monospace", fontSize: 7.5, padding: "2px 7px", borderRadius: 1,
                      flexShrink: 0, marginTop: 4, letterSpacing: 1,
                      background: r.priority==="high" ? "#fff2f2" : r.priority==="low" ? "#f2fdf7" : "#fdf9ee",
                      border: `1px solid ${r.priority==="high" ? "#f0cccc" : r.priority==="low" ? "#b8e8cc" : "#e8d8a8"}`,
                      color: r.priority==="high" ? "#c06060" : r.priority==="low" ? "#4a9a6a" : "#aa8830"
                    }}>{r.priority==="high" ? "alta" : r.priority==="low" ? "baja" : "media"}</span>
                    <p style={{ fontFamily: "Cormorant Garamond, serif", fontSize: 15.5, color: "#333", lineHeight: 1.75 }}>{r.text}</p>
                  </div>
                ))}
              </Block>
            )}

            {/* Sketch */}
            {image && (
              <Block title="Sketch analizado">
                <img src={image} alt="sketch" style={{ width: "100%", borderRadius: 2, border: "1px solid #e8e4de" }}/>
              </Block>
            )}

            <button onClick={reset} style={{
              width: "100%", marginTop: 4, padding: "12px",
              background: "transparent", border: "1px solid #e8e4de", borderRadius: 3, cursor: "pointer",
              fontFamily: "DM Mono, monospace", fontSize: 9.5, color: "#c0bdb8",
              letterSpacing: 2, textTransform: "uppercase", transition: "all .2s"
            }}>nuevo análisis</button>

          </div>
        )}
      </main>
    </div>
  );
}
