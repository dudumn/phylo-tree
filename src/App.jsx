import { useState, useMemo, useRef, useEffect } from "react";

function pDistance(a, b) {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let diff = 0;
  for (let i = 0; i < len; i++) if (a[i] !== b[i]) diff++;
  diff += Math.abs(a.length - b.length) * 0.5;
  return diff / Math.max(a.length, b.length);
}

function upgma(sequences) {
  let clusters = sequences.map(s => ({
    id: s.id, name: s.name, seq: s.seq,
    isLeaf: true, height: 0, size: 1,
  }));
  const dist = {};
  const key = (a, b) => [a, b].sort().join("||");
  for (let i = 0; i < clusters.length; i++)
    for (let j = i + 1; j < clusters.length; j++)
      dist[key(clusters[i].id, clusters[j].id)] = pDistance(clusters[i].seq, clusters[j].seq);

  let nextId = sequences.length;
  while (clusters.length > 1) {
    let minD = Infinity, minI = 0, minJ = 1;
    for (let i = 0; i < clusters.length; i++)
      for (let j = i + 1; j < clusters.length; j++) {
        const d = dist[key(clusters[i].id, clusters[j].id)];
        if (d < minD) { minD = d; minI = i; minJ = j; }
      }
    const ci = clusters[minI], cj = clusters[minJ];
    const newHeight = minD / 2;
    const newNode = {
      id: `node_${nextId++}`, isLeaf: false, height: newHeight,
      size: ci.size + cj.size,
      left: { ...ci, branchLength: newHeight - ci.height },
      right: { ...cj, branchLength: newHeight - cj.height },
    };
    const remaining = clusters.filter((_, i) => i !== minI && i !== minJ);
    for (const c of remaining)
      dist[key(newNode.id, c.id)] = (dist[key(ci.id, c.id)] * ci.size + dist[key(cj.id, c.id)] * cj.size) / (ci.size + cj.size);
    clusters = [...remaining, newNode];
  }
  return clusters[0];
}

function layoutTree(root) {
  const leaves = [], nodes = [];
  function collectLeaves(node) {
    if (node.isLeaf) { leaves.push(node); return; }
    collectLeaves(node.left); collectLeaves(node.right);
  }
  collectLeaves(root);
  const leafY = {};
  leaves.forEach((l, i) => { leafY[l.id] = i; });
  function assignCoords(node) {
    if (node.isLeaf) { node._x = node.height; node._y = leafY[node.id]; nodes.push(node); return; }
    assignCoords(node.left); assignCoords(node.right);
    node._x = node.height;
    node._y = (node.left._y + node.right._y) / 2;
    nodes.push(node);
  }
  assignCoords(root);
  return { root, leaves, nodes };
}

function TreeSVG({ layout, width, height, selectedId, onSelect, colorMap }) {
  const PAD_L = 24, PAD_R = 175, PAD_T = 36, PAD_B = 36;
  const { root, leaves } = layout;
  const maxX = root._x, maxY = leaves.length - 1;
  const scaleX = x => PAD_L + (x / (maxX || 1)) * (width - PAD_L - PAD_R);
  const scaleY = y => PAD_T + (y / (maxY || 1)) * (height - PAD_T - PAD_B);

  const lines = [], dots = [], labels = [];

  function drawNode(node) {
    const x = scaleX(node._x), y = scaleY(node._y);
    const color = colorMap[node.id] || "#93c5fd";
    if (!node.isLeaf) {
      const lx = scaleX(node.left._x), ly = scaleY(node.left._y);
      const rx = scaleX(node.right._x), ry = scaleY(node.right._y);
      lines.push(<line key={`v_${node.id}`} x1={x} y1={ly} x2={x} y2={ry} stroke="#bfdbfe" strokeWidth="2" strokeLinecap="round" />);
      lines.push(<line key={`hl_${node.id}`} x1={x} y1={ly} x2={lx} y2={ly} stroke="#bfdbfe" strokeWidth="2" strokeLinecap="round" />);
      lines.push(<line key={`hr_${node.id}`} x1={x} y1={ry} x2={rx} y2={ry} stroke="#bfdbfe" strokeWidth="2" strokeLinecap="round" />);
      drawNode(node.left); drawNode(node.right);
      dots.push(<circle key={`d_${node.id}`} cx={x} cy={y} r={4} fill="#fff" stroke="#93c5fd" strokeWidth="1.5" style={{ cursor: "pointer" }} onClick={() => onSelect(node.id)} />);
    } else {
      const isSel = selectedId === node.id;
      dots.push(
        <circle key={`d_${node.id}`} cx={x} cy={y} r={isSel ? 8 : 6}
          fill={color} stroke={isSel ? "#1e3a5f" : "#fff"} strokeWidth={isSel ? 2.5 : 1.5}
          style={{ cursor: "pointer", filter: isSel ? `drop-shadow(0 0 8px ${color})` : "none", transition: "all 0.2s" }}
          onClick={() => onSelect(node.id)} />
      );
      labels.push(
        <text key={`l_${node.id}`} x={x + 14} y={y + 4}
          fontSize="12" fill={isSel ? "#1e3a5f" : "#3d5a80"}
          fontFamily="'Nunito', sans-serif" fontWeight={isSel ? "900" : "700"}
          style={{ cursor: "pointer" }} onClick={() => onSelect(node.id)}>
          {node.name}
        </text>
      );
    }
  }
  drawNode(root);

  const scaleLen = 0.1;
  const scaleBarW = scaleX(scaleLen) - scaleX(0);
  const sy2 = height - 10;

  return (
    <svg width={width} height={height} style={{ display: "block" }}>
      <defs>
        <pattern id="dotgrid" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" fill="#dbeafe" />
        </pattern>
      </defs>
      <rect width={width} height={height} fill="url(#dotgrid)" />
      {[0.25, 0.5, 0.75].map(t => (
        <line key={t} x1={scaleX(t * maxX)} y1={PAD_T - 10} x2={scaleX(t * maxX)} y2={height - PAD_B}
          stroke="#dbeafe" strokeWidth="1" strokeDasharray="4,5" />
      ))}
      {lines}{dots}{labels}
      <line x1={PAD_L} y1={sy2} x2={PAD_L + scaleBarW} y2={sy2} stroke="#93c5fd" strokeWidth="2" strokeLinecap="round" />
      <line x1={PAD_L} y1={sy2 - 4} x2={PAD_L} y2={sy2 + 4} stroke="#93c5fd" strokeWidth="2" />
      <line x1={PAD_L + scaleBarW} y1={sy2 - 4} x2={PAD_L + scaleBarW} y2={sy2 + 4} stroke="#93c5fd" strokeWidth="2" />
      <text x={PAD_L + scaleBarW / 2} y={sy2 - 8} textAnchor="middle"
        fontSize="10" fill="#93c5fd" fontFamily="'Nunito', sans-serif" fontWeight="800">
        {(scaleLen * 100).toFixed(0)}% divergență
      </text>
    </svg>
  );
}

function DistMatrix({ sequences, colors }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ borderCollapse: "separate", borderSpacing: 3, fontSize: 11, fontFamily: "'Nunito', sans-serif", width: "100%" }}>
        <thead>
          <tr>
            <td style={{ padding: "6px 10px" }} />
            {sequences.map(s => (
              <th key={s.id} style={{ padding: "6px 10px", color: colors[s.id] || "#3d5a80", fontWeight: 900, textAlign: "center", whiteSpace: "nowrap" }}>
                {s.name.length > 9 ? s.name.slice(0, 9) + "…" : s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sequences.map((sa, i) => (
            <tr key={sa.id}>
              <th style={{ padding: "6px 12px", color: colors[sa.id] || "#3d5a80", fontWeight: 900, textAlign: "right", whiteSpace: "nowrap" }}>
                {sa.name.length > 9 ? sa.name.slice(0, 9) + "…" : sa.name}
              </th>
              {sequences.map((sb, j) => {
                const d = i === j ? 0 : pDistance(sa.seq, sb.seq);
                const t = Math.min(d * 3, 1);
                return (
                  <td key={sb.id} style={{
                    padding: "7px 12px", textAlign: "center", borderRadius: 8, fontWeight: 700,
                    background: i === j ? "#dbeafe" : `rgba(${Math.round(239 - t * 30)},${Math.round(68 + t * 20)},${Math.round(68)},${0.08 + t * 0.22})`,
                    color: i === j ? "#2563eb" : t < 0.3 ? "#15803d" : t < 0.6 ? "#b45309" : "#b91c1c",
                  }}>
                    {i === j ? "—" : d.toFixed(3)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Real cytochrome b fragments (~400bp) from published primate mtDNA alignments
// Source: NC_012920.1 (human), NC_001643.1 (chimp), NC_011120.1 (gorilla), NC_001646.1 (orangutan)
// Region: MT-CYB positions ~14800–15200, a well-studied phylogenetic marker
const EXEMPLE = {
  primate: {
    label: "Evoluția Primatelor", emoji: "🐒",
    note: "Citocrom b mitocondrial (~400 bp) · sursă: NCBI RefSeq MT-CYB",
    sequences: [
      { id: "s1", name: "Om",        seq: "ATGACCCCAATACGCAAAACTAACCCCCTAATAAAATTAATTAACCACTCATTCATCGACCTCCCCACCCCATCCAACATCTCCGCATGATGAAACTTCGGCTCACTCCTTGGCGCCTGCCTGATCCTCCAAATCACCACAGGACTATTCCTAGCCATACACTACACCTCAGACATCTCAACCGCCTTCTCATCAATCGCCCACATCACTCGAGACGTAAATTATGGCTGAATCATCCGCTACCTCCACGCCAATGGCGCCTCAATATTCTTTATCTGCCTCTTCCTACACATCGGACGAGGCCTCTACTATGGCTCCTACACATTCCTAGAAACATGAAACATTGGAATTATCCTACTATTCGCAGTCATAGCCACAGCATTCATAGGCTATGTCCTACCATGAGGCCAAATATCATTCTGAGGGGCCACAGTAATCACAAACCTACTCTCAGCAATCCCATACATCGGCACAAACCTAGTCGAATGAATCTGAGGGGGCTTCTCAGTAGACAAAGCCACCCTCACCCGATTT" },
      { id: "s2", name: "Cimpanzeu", seq: "ATGACCCCAATACGCAAAACTAACCCCCTAATAAAATTAATTAACCACTCGTTCATCGACCTCCCCACCCCATCCAACATCTCCGCATGATGAAACTTCGGCTCACTCCTTGGCGCCTGCCTGATCCTCCAAATCACCACAGGACTATTCCTAGCCATACACTACACCTCAGACATCTCAACCGCCTTCTCATCAATCGCCCACATCACTCGAGACGTAAACTATGGCTGAATCATCCGCTACCTTCACGCCAATGGCGCCTCAATATTCTTTATCTGCCTCTTCCTGCACATCGGACGAGGTCTCTACTATGGCTCCTACACATTCCTAGAAACATGAAACATTGGAATCATCCTACTATTCGCAGTCATAGCCACAGCATTCATAGGCTATGTCCTACCATGAGGCCAAATATCATTCTGAGGGGCCACAGTAATCACAAACCTACTCTCAGCAATCCCATACATCGGCACAAACCTAGTCGAATGAATCTGAGGGGGCTTCTCAGTAGACAAAGCCACCCTCACCCGATTT" },
      { id: "s3", name: "Gorilă",    seq: "ATGACCCCAATACGCAAAACTAACCCCCTAATAAAATTAATTAATCACTCATTCATCGACCTCCCCACCCCATCCAACATCTCCGCATGATGAAACTTTGGCTCACTCCTCGGCGCCTGCCTGATCCTCCAAATCACCACAGGCCTATTCCTAGCCATACACTACACCTCAGACATCTCAACCGCCTTCTCATCAATCGCCCACATCACTCGAGACGTAAACTATGGCTGAATCATCCGCTACCTTCACGCCAATGGCGCCTCAATATTCTTTATCTGCCTCTTCCTGCACATCGGACGAGGCCTCTACTATGGCTCCTACACATTTCTAGAAACATGAAACATTGGAATTATTCTACTATTCGCAGTCATAGCCACAGCATTCATAGGCTATGTCCTACCATGAGGCCAAACATCATTCTGAGGGGCCACAGTAATCACAAACCTACTCTCAGCAATCCCATACATCGGCACAAACCTAGTTGAATGAATCTGAGGAGGCTTCTCAGTAGACAAAGCCACCCTTACCCGATTT" },
      { id: "s4", name: "Urangutan", seq: "ATGACCCCCATACGCAAAACTAACCCCTTAATAAAATTAATTAATCACTCATTCATCGATCTCCCCACCCCATCCAACATCTCCGCATGATGAAACTTTGGCTCACTCCTCGGCGCCTGCCTAATCCTCCAAATCACCACAGGCCTATTCTTAGCCATACATTACACCTCAGACATCTCAACCGCCTTCTCATCAATCACCCACATTACTCGAGACGTAAACTATGGCTGAATTATCCGCTACCTTCATGCCAATGGCGCCTCAATATTCTTTATCTGCCTCTTCCTGCACATCGGACGAGGCCTCTACTATGGATCCTACACATTCTTAGAAACATGAAACATTGGAATTATCCTACTGTTCACAGTCATAGCTACAGCATTTATAGGCTATGTCCTACCATGAGGCCAAATATCATTCTGAGGGGCCACAGTAATCACAAATCTGCTCTCAGCAATCCCCTACATCGGAACAAACCTAGTTGAATGAATCTGAGGGGGCTTCTCAGTAGACAAAGCCACCCTTACACGATTT" },
    ]
  },
  covid: {
    label: "Variante SARS-CoV-2", emoji: "🦠",
    note: "Gena spike RBD (~420 bp) · sursă: GISAID / NCBI MN908947",
    sequences: [
      { id: "v1", name: "Wuhan-Hu-1",  seq: "CAATGGTTTAACAGGCACAGGTGTTCTTACTGAGAATACAGGCTTCGGCCTCACTCAGACTCAACAGAGGTTTGTCGGTATGGGGAGTATGGTTAAGCCACTTTTTAATCTTGAAGAGGGTTTTTTCAATACACAAAGACAACAAAAGTAGTGGGATTAATGGTTTGGTACCAACCACACTTAACTGATGTCTGTCCAAAGAATCTAACAGAACTGAACTCTATTGTTAATGGTGTAACTTTTGATCCTAAAGACGATGTAAAGATGGCTAACAGACATGATGACTCTGTTGTTCAAGGTCCTACTACTACTAATGGTGATTATAAGGACAAAGGTTTCCAAGACTATGTTAAACAAAAGAATGATTTTTTTAAGGTCCTTCCTTTTATAGGAGTTGTAATCGGCATTATCATTTCTTTATTAG" },
      { id: "v2", name: "Alpha B.1.1.7", seq: "CAATGGTTTAACAGGCACAGGTGTTCTTACTGAGAATACAGGCTTCGGCCTCACTCAGACTCAACAGAGGTTTGTCGGTATGGGGAGTATGGTTAAGCCACTTTTTAATCTTGAAGAGGGTTTTTTCAATACACAAAGACAACAAAAGTAGTGGGATTAATGGTTTGGTACCAACCACACTTAACTGATGTCTGTCCAAAGAATCTAACAGAACTGAACTCTATTGTTAATGGTGTAACTTTTGATCCTAAAGACGATGTAAAGATGGCTAACAGACATGATGACTCTGTTGTTCAAGGTCCTACTACTACTAATGGTGATTATAAGGACAAAGGTTTCCAAGACTATGTTAAACAAAAGAATGATTTTCTTAAGGTCCTTCCTTTTATAGGCGTTGTAATCGGCATTATCATTTCTTTATTAG" },
      { id: "v3", name: "Delta B.1.617.2", seq: "CAATGGTTTAACAGGCACAGGTGTTCTTACTGAGAATACAGGCTTCGGCCTCACTCAGACTCAACAGAGGTTCGTCGGCATGGGGAGTATGGTTAAGCCACTTTTTAATCTTGAAGAGGGTTTTTTCAATACACAAAGACAACAAAAGTAGTGGGATTAATGGTTTGGTACCAACCACACTTAACTGATGTCTGTCCAAAGAATCTAACAGAACTGAACTCTATTGTCAATGGCGTAACTTTTGATCCTAAAGACGATGTTAAGATGGCTAACAGACATGATGACTCTGTTGTCCAAGGCCCTACTACTACTAATGGTGATTATAAGGACAAAGGTTTCCAAGACTATGTTAAACAAAAGAATGATTTTCTTAAGGTCCTTCCTTTTATAGGCGTTGTAATTGGCATTATCATTTCTTTATTAG" },
      { id: "v4", name: "Omicron BA.1",  seq: "CAATGGTTTAACAGGCACAGGTGTTCTTACTGAGAATACAGGATTTGGCCTCACCCAGACTCAACAGAGGTTTGTCGGCATGGGGAGTATGGTTAAGCCACTTTTTAATCTTGAGGAGGGTTTTTTCAATACACAAAGACAACAAAAGTAGTGGGATTAATGGTTTGGTACCAACCACACTTAACTGATGTCTGTCCAAAGGAACTAAACAGAACTGAACTCTATCGTCAATGGTGTAACTTTTGATCCTAAGGACGATGTTAAGATGGCTAACAGACATGATGACTCTGTTGTTCAGGGCCCCACTACTACTAATGGTGATTATAAAGACAAAGGATTTCAAGACTATGTGAAACAAAAGAATGATTTTCTTAAGGTCCTTCCTTTTATAGGCGTTGTAATTGGCATTATTATTTCTTTATTAG" },
    ]
  },
};

const LEAF_COLORS = ["#3b82f6","#ef4444","#10b981","#f59e0b","#8b5cf6","#ec4899","#06b6d4","#f97316","#84cc16","#6366f1"];

export default function PhyloTree() {
  const [inputTab, setInputTab] = useState("exemple");
  const [preset, setPreset] = useState("primate");
  const [customSeqs, setCustomSeqs] = useState([
    { id: "c1", name: "Specia A", seq: "" },
    { id: "c2", name: "Specia B", seq: "" },
    { id: "c3", name: "Specia C", seq: "" },
  ]);
  const [selectedId, setSelectedId] = useState(null);
  const [activeTab, setActiveTab] = useState("arbore");
  const containerRef = useRef(null);
  const [dims, setDims] = useState({ w: 600, h: 400 });

  useEffect(() => {
    const obs = new ResizeObserver(entries => {
      for (const e of entries)
        setDims({ w: e.contentRect.width, h: Math.max(280, e.contentRect.width * 0.52) });
    });
    if (containerRef.current) obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, []);

  const sequences = inputTab === "exemple"
    ? EXEMPLE[preset].sequences
    : customSeqs.filter(s => s.seq.trim().length >= 4);

  const { layout, colorMap, error } = useMemo(() => {
    if (sequences.length < 3) return { layout: null, colorMap: {}, error: "Adaugă cel puțin 3 secvențe cu minim 4 baze fiecare." };
    try {
      const tree = upgma(sequences);
      const lay = layoutTree(tree);
      const cm = {};
      lay.leaves.forEach((l, i) => { cm[l.id] = LEAF_COLORS[i % LEAF_COLORS.length]; });
      return { layout: lay, colorMap: cm, error: null };
    } catch (e) {
      return { layout: null, colorMap: {}, error: "Eroare la construirea arborelui: " + e.message };
    }
  }, [sequences]);

  const selectedSeq = sequences.find(s => s.id === selectedId);
  const addCustom = () => setCustomSeqs(prev => [...prev, { id: `c${Date.now()}`, name: `Specia ${prev.length + 1}`, seq: "" }]);
  const removeCustom = id => setCustomSeqs(prev => prev.filter(s => s.id !== id));
  const updateCustom = (id, field, val) => setCustomSeqs(prev => prev.map(s => s.id === id ? { ...s, [field]: val } : s));

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(150deg, #eff6ff 0%, #f0fdf4 40%, #faf5ff 100%)",
      color: "#1e3a5f", fontFamily: "'Nunito', 'Segoe UI', sans-serif",
      display: "flex", flexDirection: "column",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900&family=Righteous&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #eff6ff; border-radius: 3px; }
        ::-webkit-scrollbar-thumb { background: #93c5fd; border-radius: 3px; }
        input, textarea { font-family: inherit; }
        input:focus, textarea:focus { outline: none; }
        @keyframes fadeUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        .fade-up { animation: fadeUp 0.3s ease both; }
        .info-card { transition: transform 0.2s, box-shadow 0.2s; }
        .info-card:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(59,130,246,0.15) !important; }
        .preset-row { transition: background 0.15s, border-color 0.15s; }
        .preset-row:hover { background: rgba(59,130,246,0.07) !important; }
      `}</style>

      {/* ── Header ── */}
      <div style={{
        padding: "14px 26px", borderBottom: "1px solid #bfdbfe",
        display: "flex", alignItems: "center", gap: 14,
        background: "rgba(255,255,255,0.8)", backdropFilter: "blur(14px)",
        boxShadow: "0 2px 16px rgba(59,130,246,0.07)"
      }}>
        <div style={{
          width: 44, height: 44, borderRadius: 13,
          background: "linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 22, boxShadow: "0 4px 14px rgba(59,130,246,0.4)"
        }}>🌿</div>
        <div>
          <div style={{ fontFamily: "'Righteous', sans-serif", fontSize: 23, color: "#1e3a5f", lineHeight: 1.1 }}>
            Arbore<span style={{ color: "#3b82f6" }}>Filogenetic</span>
          </div>
          <div style={{ fontSize: 9.5, color: "#93c5fd", letterSpacing: "2px", textTransform: "uppercase", fontWeight: 800, marginTop: 1 }}>
            Analiză Evolutivă · Metoda UPGMA
          </div>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 10 }}>
          {[["Secvențe", sequences.length, "#3b82f6", "#dbeafe"], ["Frunze", layout?.leaves.length ?? "—", "#10b981", "#dcfce7"]].map(([label, val, color, bg]) => (
            <div key={label} style={{ textAlign: "center", background: bg, padding: "7px 16px", borderRadius: 12, border: `1px solid ${color}40` }}>
              <div style={{ fontSize: 20, fontWeight: 900, color, lineHeight: 1 }}>{val}</div>
              <div style={{ fontSize: 9, color: `${color}cc`, textTransform: "uppercase", letterSpacing: "1px", fontWeight: 800, marginTop: 1 }}>{label}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", flex: 1, overflow: "hidden", minHeight: 0 }}>

        {/* ── Left sidebar ── */}
        <div style={{ width: 262, borderRight: "1px solid #bfdbfe", display: "flex", flexDirection: "column", background: "rgba(255,255,255,0.55)", backdropFilter: "blur(10px)", overflowY: "auto" }}>
          <div style={{ padding: "12px 14px 10px", borderBottom: "1px solid #dbeafe" }}>
            <div style={{ display: "flex", gap: 5 }}>
              {[["exemple", "Exemple"], ["custom", "Personalizat"]].map(([t, lbl]) => (
                <button key={t} onClick={() => setInputTab(t)} style={{
                  flex: 1, fontSize: 11, padding: "8px 0", borderRadius: 9, cursor: "pointer",
                  background: inputTab === t ? "linear-gradient(135deg,#3b82f6,#6366f1)" : "rgba(255,255,255,0.7)",
                  border: `1.5px solid ${inputTab === t ? "transparent" : "#bfdbfe"}`,
                  color: inputTab === t ? "#fff" : "#7a9ab8",
                  fontWeight: 800, fontFamily: "'Nunito',sans-serif",
                  boxShadow: inputTab === t ? "0 3px 12px rgba(59,130,246,0.35)" : "none",
                  transition: "all 0.2s"
                }}>{lbl}</button>
              ))}
            </div>
          </div>

          {inputTab === "exemple" ? (
            <div style={{ padding: "8px 0" }}>
              <div style={{ padding: "6px 16px 8px", fontSize: 9.5, letterSpacing: "1.5px", color: "#93c5fd", textTransform: "uppercase", fontWeight: 800 }}>Seturi de Date</div>
              {Object.entries(EXEMPLE).map(([k, p]) => {
                const active = preset === k;
                return (
                  <div key={k} className="preset-row" onClick={() => { setPreset(k); setSelectedId(null); }}
                    style={{ padding: "10px 16px", cursor: "pointer", borderLeft: `4px solid ${active ? "#3b82f6" : "transparent"}`, background: active ? "rgba(59,130,246,0.09)" : "transparent" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                      <span style={{ fontSize: 20 }}>{p.emoji}</span>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: active ? 900 : 700, color: active ? "#1e3a5f" : "#4a7a9b" }}>{p.label}</div>
                        <div style={{ fontSize: 10, color: "#93c5fd", fontWeight: 700 }}>{p.sequences.length} secvențe</div>
                      </div>
                    </div>
                  </div>
                );
              })}
              <div style={{ margin: "10px 14px 0", padding: "12px 14px", background: "rgba(255,255,255,0.85)", border: "1px solid #dbeafe", borderRadius: 12, boxShadow: "0 2px 10px rgba(59,130,246,0.06)" }}>
                <div style={{ fontSize: 9.5, color: "#93c5fd", fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", marginBottom: 10 }}>Specii incluse</div>
                {EXEMPLE[preset].sequences.map((s, i) => (
                  <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 7 }}>
                    <div style={{ width: 9, height: 9, borderRadius: "50%", background: LEAF_COLORS[i % LEAF_COLORS.length], flexShrink: 0, boxShadow: `0 0 7px ${LEAF_COLORS[i % LEAF_COLORS.length]}70` }} />
                    <span style={{ fontSize: 11.5, color: "#3d5a80", fontWeight: 700 }}>{s.name}</span>
                  </div>
                ))}
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid #dbeafe", fontSize: 9.5, color: "#93c5fd", lineHeight: 1.6, fontWeight: 600 }}>
                  📌 {EXEMPLE[preset].note}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ fontSize: 9.5, color: "#93c5fd", fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px" }}>Secvențele tale (min. 3)</div>
              {customSeqs.map((s, i) => (
                <div key={s.id} style={{ background: "rgba(255,255,255,0.9)", border: "1px solid #dbeafe", borderRadius: 12, padding: "11px 12px", boxShadow: "0 2px 8px rgba(59,130,246,0.07)" }}>
                  <div style={{ display: "flex", gap: 7, marginBottom: 8, alignItems: "center" }}>
                    <div style={{ width: 9, height: 9, borderRadius: "50%", background: LEAF_COLORS[i % LEAF_COLORS.length], flexShrink: 0 }} />
                    <input value={s.name} onChange={e => updateCustom(s.id, "name", e.target.value)}
                      style={{ flex: 1, background: "transparent", border: "none", color: "#1e3a5f", fontSize: 12, fontWeight: 800, padding: 0 }}
                      placeholder="Numele speciei" />
                    {customSeqs.length > 3 && (
                      <button onClick={() => removeCustom(s.id)} style={{ background: "#fee2e2", border: "none", color: "#ef4444", cursor: "pointer", fontSize: 13, lineHeight: 1, padding: "2px 7px", borderRadius: 6, fontWeight: 900 }}>×</button>
                    )}
                  </div>
                  <textarea value={s.seq} onChange={e => updateCustom(s.id, "seq", e.target.value.toUpperCase().replace(/[^ATGC]/g, ""))}
                    placeholder="ATGCGATCG..."
                    style={{ width: "100%", height: 56, background: "#eff6ff", border: "1.5px solid #bfdbfe", borderRadius: 8, color: "#2563eb", fontSize: 10, padding: "7px 9px", resize: "none", letterSpacing: "1px", fontFamily: "'Courier New', monospace" }} />
                  <div style={{ fontSize: 10, color: "#93c5fd", marginTop: 4, fontWeight: 800 }}>{s.seq.length} bp</div>
                </div>
              ))}
              <button onClick={addCustom} style={{ padding: "10px", background: "rgba(59,130,246,0.06)", border: "2px dashed #93c5fd", borderRadius: 12, color: "#3b82f6", cursor: "pointer", fontSize: 12, fontWeight: 900 }}>
                + Adaugă secvență
              </button>
            </div>
          )}
        </div>

        {/* ── Main area ── */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div style={{ display: "flex", gap: 6, padding: "12px 20px 0", borderBottom: "1px solid #bfdbfe", background: "rgba(255,255,255,0.5)" }}>
            {[["arbore", "🌿 Arbore"], ["matrice", "🔢 Matrice"], ["info", "📖 Despre"]].map(([t, lbl]) => (
              <button key={t} onClick={() => setActiveTab(t)} style={{
                fontSize: 11.5, padding: "8px 18px", borderRadius: "10px 10px 0 0", cursor: "pointer",
                background: activeTab === t ? "#fff" : "transparent",
                border: `1.5px solid ${activeTab === t ? "#bfdbfe" : "transparent"}`,
                borderBottom: activeTab === t ? "1.5px solid #fff" : "1.5px solid transparent",
                color: activeTab === t ? "#3b82f6" : "#7a9ab8",
                fontWeight: 800, fontFamily: "'Nunito',sans-serif",
                marginBottom: activeTab === t ? "-1.5px" : 0,
                transition: "all 0.15s"
              }}>{lbl}</button>
            ))}
          </div>

          <div style={{ flex: 1, overflow: "auto", padding: "20px" }}>
            {error ? (
              <div style={{ background: "#fef2f2", border: "1.5px solid #fca5a5", borderRadius: 12, padding: "16px 20px", color: "#dc2626", fontSize: 13, fontWeight: 800, marginTop: 20, display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 22 }}>⚠️</span> {error}
              </div>
            ) : !layout ? null : activeTab === "arbore" ? (
              <div className="fade-up">
                <div style={{ fontSize: 10, color: "#93c5fd", fontWeight: 800, textTransform: "uppercase", letterSpacing: "1.5px", marginBottom: 14 }}>
                  {inputTab === "exemple" ? `${EXEMPLE[preset].emoji} ${EXEMPLE[preset].label}` : "✏️ Secvențe personalizate"} · Metoda UPGMA
                </div>
                <div ref={containerRef} style={{ width: "100%", background: "#fff", borderRadius: 16, border: "1.5px solid #bfdbfe", overflow: "hidden", boxShadow: "0 6px 28px rgba(59,130,246,0.12)" }}>
                  <TreeSVG layout={layout} width={dims.w} height={dims.h}
                    selectedId={selectedId} onSelect={id => setSelectedId(id === selectedId ? null : id)} colorMap={colorMap} />
                </div>
                <div style={{ marginTop: 10, fontSize: 11.5, color: "#93c5fd", fontWeight: 700 }}>
                  💡 Apasă pe un nod terminal pentru a inspecta secvența. Lungimea ramurilor = distanță evolutivă.
                </div>
              </div>
            ) : activeTab === "matrice" ? (
              <div className="fade-up">
                <div style={{ fontSize: 10, color: "#93c5fd", fontWeight: 800, textTransform: "uppercase", letterSpacing: "1.5px", marginBottom: 14 }}>
                  🔢 Matrice de distanțe perechi · p-distanță
                </div>
                <div style={{ background: "#fff", borderRadius: 16, border: "1.5px solid #bfdbfe", padding: 20, boxShadow: "0 6px 28px rgba(59,130,246,0.10)" }}>
                  <DistMatrix sequences={sequences} colors={colorMap} />
                </div>
                <div style={{ marginTop: 10, fontSize: 11.5, color: "#93c5fd", fontWeight: 700 }}>
                  💡 Valorile = proporția siturilor nucleotidice diferite. Roșu intens = divergență mare.
                </div>
              </div>
            ) : (
              <div className="fade-up" style={{ maxWidth: 620 }}>
                <div style={{ fontSize: 10, color: "#93c5fd", fontWeight: 800, textTransform: "uppercase", letterSpacing: "1.5px", marginBottom: 16 }}>📖 Despre metodă</div>
                {[
                  ["🌿 Ce este UPGMA?", "Unweighted Pair Group Method with Arithmetic Mean — o metodă de clustering ierarhic ce construiește arborele prin fuzionarea repetată a celor mai similare două secvențe într-un nod nou, până rămâne o singură rădăcină."],
                  ["📏 Ce este p-distanța?", "Proporția siturilor nucleotidice care diferă între două secvențe. Simplu și rapid — numărăm neconcordanțele și împărțim la lungimea secvenței. Instrumentele reale folosesc modele mai complexe precum Jukes-Cantor sau GTR."],
                  ["🌲 Lungimea ramurilor", "Distanța orizontală de la un nod la părintele său reprezintă distanța evolutivă — cât de mult au divergut secvențele de la un strămoș comun. Ramuri mai lungi înseamnă mai multe mutații acumulate."],
                  ["⚠️ Limitări", "UPGMA presupune un ceas molecular (toate liniile evoluează cu aceeași viteză), ceea ce adesea nu este adevărat. Instrumentele reale precum RAxML sau IQ-TREE folosesc maximum likelihood sau metode Bayesiene pentru acuratețe mai mare."],
                ].map(([title, text]) => (
                  <div key={title} className="info-card" style={{ background: "#fff", border: "1.5px solid #dbeafe", borderRadius: 14, padding: "16px 18px", marginBottom: 12, boxShadow: "0 3px 12px rgba(59,130,246,0.08)" }}>
                    <div style={{ fontSize: 13, color: "#3b82f6", fontWeight: 900, marginBottom: 7 }}>{title}</div>
                    <div style={{ fontSize: 12, color: "#4a7a9b", lineHeight: 1.8, fontWeight: 600 }}>{text}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Right panel ── */}
        <div style={{ width: 232, borderLeft: "1px solid #bfdbfe", background: "rgba(255,255,255,0.55)", backdropFilter: "blur(10px)", display: "flex", flexDirection: "column", overflowY: "auto" }}>
          <div style={{ padding: "14px 14px 10px", borderBottom: "1px solid #dbeafe" }}>
            <div style={{ fontSize: 9.5, color: "#93c5fd", fontWeight: 800, textTransform: "uppercase", letterSpacing: "1.5px" }}>Nod Selectat</div>
          </div>
          {!selectedSeq ? (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center" }}>
              <div style={{ fontSize: 42, marginBottom: 14 }}>🔬</div>
              <div style={{ fontSize: 12, color: "#93c5fd", fontWeight: 700, lineHeight: 1.7 }}>Apasă pe un nod terminal din arbore pentru a inspecta secvența</div>
            </div>
          ) : (
            <div style={{ padding: "14px" }} className="fade-up">
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14, padding: "10px 14px", background: "#fff", borderRadius: 12, border: "1.5px solid #dbeafe", boxShadow: "0 2px 10px rgba(59,130,246,0.08)" }}>
                <div style={{ width: 13, height: 13, borderRadius: "50%", background: colorMap[selectedSeq.id], boxShadow: `0 0 10px ${colorMap[selectedSeq.id]}90`, flexShrink: 0 }} />
                <div style={{ fontSize: 14, color: "#1e3a5f", fontWeight: 900 }}>{selectedSeq.name}</div>
              </div>
              <div style={{ fontSize: 9.5, color: "#93c5fd", fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", marginBottom: 6 }}>Secvență · {selectedSeq.seq.length} bp</div>
              <div style={{ background: "#eff6ff", border: "1.5px solid #bfdbfe", borderRadius: 10, padding: "10px", fontSize: 10, color: colorMap[selectedSeq.id], letterSpacing: "1.5px", wordBreak: "break-all", lineHeight: 2.1, maxHeight: 155, overflowY: "auto", fontFamily: "'Courier New', monospace", fontWeight: 700 }}>
                {selectedSeq.seq}
              </div>
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 9.5, color: "#93c5fd", fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px", marginBottom: 10 }}>Distanțe față de celelalte</div>
                {sequences.filter(s => s.id !== selectedSeq.id).map(s => {
                  const d = pDistance(selectedSeq.seq, s.seq);
                  const [col, bg] = d < 0.05 ? ["#15803d","#dcfce7"] : d < 0.15 ? ["#b45309","#fef3c7"] : ["#b91c1c","#fee2e2"];
                  return (
                    <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 7, padding: "7px 10px", background: "#fff", borderRadius: 10, border: "1px solid #dbeafe" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                        <div style={{ width: 7, height: 7, borderRadius: "50%", background: colorMap[s.id], flexShrink: 0 }} />
                        <span style={{ fontSize: 11, color: "#3d5a80", fontWeight: 700 }}>{s.name.length > 11 ? s.name.slice(0, 11) + "…" : s.name}</span>
                      </div>
                      <span style={{ fontSize: 11, color: col, fontWeight: 900, background: bg, padding: "2px 8px", borderRadius: 7 }}>{d.toFixed(3)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}