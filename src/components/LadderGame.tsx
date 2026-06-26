"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";

// ─── Constants ────────────────────────────────────────────────────────────────
const NUM_ROWS = 15;
const COLUMN_WIDTH = 80;
const ROW_HEIGHT = 32;
const PADDING_X = 55;
const PADDING_TOP = 72;
const PADDING_BOTTOM = 72;
const MIN_PLAYERS = 2;
const MAX_PLAYERS = 8;
const ANIM_DURATION = 2800; // ms — longer for suspense

const PLAYER_COLORS = [
  "#6366f1",
  "#ec4899",
  "#10b981",
  "#f59e0b",
  "#3b82f6",
  "#ef4444",
  "#8b5cf6",
  "#14b8a6",
];

// ─── Types ─────────────────────────────────────────────────────────────────────
type GamePhase = "setup" | "playing" | "complete";

interface Point { x: number; y: number; }
interface PathData { points: Point[]; endCol: number; }
interface RevealInfo { player: string; prize: string; color: string; }

// ─── Helpers ───────────────────────────────────────────────────────────────────
function getX(col: number) { return PADDING_X + col * COLUMN_WIDTH; }
function getY(row: number) { return PADDING_TOP + row * ROW_HEIGHT; }

function generateLadder(numPlayers: number): boolean[][] {
  const rungs: boolean[][] = Array.from({ length: NUM_ROWS }, () =>
    new Array(numPlayers - 1).fill(false)
  );
  const attempts = numPlayers * NUM_ROWS * 3;
  for (let i = 0; i < attempts; i++) {
    const row = Math.floor(Math.random() * NUM_ROWS);
    const col = Math.floor(Math.random() * (numPlayers - 1));
    if (!rungs[row][col]) {
      const leftClear = col === 0 || !rungs[row][col - 1];
      const rightClear = col >= numPlayers - 2 || !rungs[row][col + 1];
      if (leftClear && rightClear) rungs[row][col] = true;
    }
  }
  return rungs;
}

function tracePath(startCol: number, rungs: boolean[][]): PathData {
  const points: Point[] = [];
  let col = startCol;
  points.push({ x: getX(col), y: getY(0) });
  for (let r = 0; r < NUM_ROWS; r++) {
    const rungY = getY(r + 1);
    if (col < rungs[r].length && rungs[r][col]) {
      points.push({ x: getX(col), y: rungY }); col++;
      points.push({ x: getX(col), y: rungY });
    } else if (col > 0 && rungs[r][col - 1]) {
      points.push({ x: getX(col), y: rungY }); col--;
      points.push({ x: getX(col), y: rungY });
    } else {
      points.push({ x: getX(col), y: rungY });
    }
  }
  return { points, endCol: col };
}

function buildPathD(points: Point[]): string {
  if (points.length === 0) return "";
  return points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x} ${p.y}`).join(" ");
}

// Fast → VERY SLOW (suspense!) → Fast (reveal!)
function suspenseEasing(t: number): number {
  if (t < 0.40) {
    const s = t / 0.40;
    const ease = s < 0.5 ? 2 * s * s : 1 - Math.pow(-2 * s + 2, 2) / 2;
    return ease * 0.55;
  } else if (t < 0.80) {
    return 0.55 + ((t - 0.40) / 0.40) * 0.10; // barely moves — pure tension
  } else {
    const s = (t - 0.80) / 0.20;
    return 0.65 + (1 - Math.pow(1 - s, 3)) * 0.35; // snap to destination
  }
}

function truncate(s: string, max = 6): string {
  return s.length > max ? s.slice(0, max) + "…" : s;
}

// ─── Confetti ──────────────────────────────────────────────────────────────────
function Confetti({ active }: { active: boolean }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 72 }, (_, i) => ({
        id: i,
        left: 3 + Math.random() * 94,
        color: PLAYER_COLORS[i % PLAYER_COLORS.length],
        width: 7 + Math.random() * 9,
        height: 5 + Math.random() * 6,
        delay: Math.random() * 3,
        duration: 2.8 + Math.random() * 2,
        initRot: Math.random() * 360,
      })),
    [] // generated once
  );

  if (!active) return null;
  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {pieces.map((p) => (
        <div
          key={p.id}
          className="absolute top-0"
          style={{
            left: `${p.left}%`,
            width: p.width,
            height: p.height,
            backgroundColor: p.color,
            borderRadius: "2px",
            transform: `rotate(${p.initRot}deg)`,
            animation: `confetti-fall ${p.duration}s ${p.delay}s cubic-bezier(0.25,0.46,0.45,0.94) both`,
          }}
        />
      ))}
    </div>
  );
}

// ─── Reveal Modal ──────────────────────────────────────────────────────────────
function RevealModal({ info, onClose }: { info: RevealInfo; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 2200);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center cursor-pointer"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/70 animate-fade-in" />
      <div className="relative z-10 text-center px-10 animate-reveal-pop select-none">
        <div className="text-white/55 text-xl font-semibold mb-3 tracking-widest uppercase">
          {info.player}
        </div>
        <div className="text-white/30 text-4xl mb-4">↓</div>
        <div
          className="text-7xl sm:text-8xl font-black tracking-tight animate-prize-glow"
          style={{ color: info.color }}
        >
          {info.prize}
        </div>
        <div className="text-white/25 text-sm mt-8 tracking-widest">TAP TO CONTINUE</div>
      </div>
    </div>
  );
}

// ─── Setup Phase ───────────────────────────────────────────────────────────────
interface SetupProps {
  players: string[];
  prizes: string[];
  onPlayersChange: (p: string[]) => void;
  onPrizesChange: (p: string[]) => void;
  onStart: () => void;
}

function SetupPhase({ players, prizes, onPlayersChange, onPrizesChange, onStart }: SetupProps) {
  const addSlot = () => {
    if (players.length >= MAX_PLAYERS) return;
    onPlayersChange([...players, `플레이어 ${players.length + 1}`]);
    onPrizesChange([...prizes, `항목 ${prizes.length + 1}`]);
  };
  const removeSlot = () => {
    if (players.length <= MIN_PLAYERS) return;
    onPlayersChange(players.slice(0, -1));
    onPrizesChange(prizes.slice(0, -1));
  };

  const inputCls =
    "w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-700/50 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition";

  return (
    <div className="space-y-5 max-w-md mx-auto animate-fade-in">
      <div className="bg-white dark:bg-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-700 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-zinc-900 dark:text-zinc-100">참가자</h2>
          <div className="flex items-center gap-2">
            <button onClick={removeSlot} disabled={players.length <= MIN_PLAYERS}
              className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-600 disabled:opacity-30 text-xl font-bold text-zinc-700 dark:text-zinc-300 transition-colors flex items-center justify-center">−</button>
            <span className="w-6 text-center text-sm font-medium text-zinc-600 dark:text-zinc-400">{players.length}</span>
            <button onClick={addSlot} disabled={players.length >= MAX_PLAYERS}
              className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-600 disabled:opacity-30 text-xl font-bold text-zinc-700 dark:text-zinc-300 transition-colors flex items-center justify-center">+</button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {players.map((p, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: PLAYER_COLORS[i % PLAYER_COLORS.length] }} />
              <input type="text" value={p} onChange={(e) => { const n = [...players]; n[i] = e.target.value; onPlayersChange(n); }} className={inputCls} />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-700 p-5">
        <h2 className="font-semibold text-zinc-900 dark:text-zinc-100 mb-4">결과 항목</h2>
        <div className="grid grid-cols-2 gap-2">
          {prizes.map((pr, i) => (
            <input key={i} type="text" value={pr}
              onChange={(e) => { const n = [...prizes]; n[i] = e.target.value; onPrizesChange(n); }}
              className={inputCls} />
          ))}
        </div>
      </div>

      <button onClick={onStart}
        className="w-full py-3.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 active:bg-indigo-700 text-white font-semibold text-lg transition-colors shadow-sm">
        사다리 생성하기 🪜
      </button>
    </div>
  );
}

// ─── Main Game ─────────────────────────────────────────────────────────────────
export default function LadderGame() {
  const [phase, setPhase] = useState<GamePhase>("setup");
  const [players, setPlayers] = useState(["플레이어 1", "플레이어 2", "플레이어 3"]);
  const [prizes, setPrizes] = useState(["1등 🥇", "2등 🥈", "꽝 💀"]);
  const [rungs, setRungs] = useState<boolean[][]>([]);
  const [results, setResults] = useState<number[]>([]);
  const [paths, setPaths] = useState<PathData[]>([]);
  const [revealed, setRevealed] = useState<boolean[]>([]);
  const [animating, setAnimating] = useState<number | null>(null);
  const [revealModal, setRevealModal] = useState<RevealInfo | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [ladderShake, setLadderShake] = useState(false);

  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const ballRef = useRef<SVGCircleElement | null>(null);
  const statusRef = useRef<HTMLSpanElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const animatingRef = useRef<number | null>(null);
  const pendingRevealRef = useRef<number | null>(null);

  // Keep stable refs to avoid stale closures in rAF tick
  const playersRef = useRef(players);
  const prizesRef = useRef(prizes);
  const resultsRef = useRef(results);
  useEffect(() => { playersRef.current = players; }, [players]);
  useEffect(() => { prizesRef.current = prizes; }, [prizes]);
  useEffect(() => { resultsRef.current = results; }, [results]);

  const numPlayers = players.length;
  const svgW = PADDING_X * 2 + (numPlayers - 1) * COLUMN_WIDTH;
  const svgH = PADDING_TOP + NUM_ROWS * ROW_HEIGHT + PADDING_BOTTOM;
  const bottomY = getY(NUM_ROWS);

  const cancelAnim = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    animatingRef.current = null;
    if (ballRef.current) {
      ballRef.current.setAttribute("opacity", "0");
      ballRef.current.classList.remove("ball-suspense");
    }
  }, []);

  const startGame = useCallback(() => {
    cancelAnim();
    setRevealModal(null);
    setShowConfetti(false);
    pendingRevealRef.current = null;

    const newRungs = generateLadder(numPlayers);
    const newPaths: PathData[] = [];
    const newResults: number[] = [];
    for (let i = 0; i < numPlayers; i++) {
      const pd = tracePath(i, newRungs);
      newPaths.push(pd);
      newResults.push(pd.endCol);
    }
    setRungs(newRungs);
    setPaths(newPaths);
    setResults(newResults);
    setRevealed(new Array(numPlayers).fill(false));
    setAnimating(null);
    setPhase("playing");

    setLadderShake(true);
    setTimeout(() => setLadderShake(false), 700);
  }, [numPlayers, cancelAnim]);

  const revealPlayer = useCallback(
    (idx: number) => {
      if (animatingRef.current !== null || revealed[idx] || revealModal !== null) return;
      const pathEl = pathRefs.current[idx];
      if (!pathEl) return;
      const length = pathEl.getTotalLength();
      pathEl.style.strokeDasharray = `${length}`;
      pathEl.style.strokeDashoffset = `${length}`;

      if (ballRef.current) {
        const color = PLAYER_COLORS[idx % PLAYER_COLORS.length];
        ballRef.current.setAttribute("fill", color);
        ballRef.current.setAttribute("stroke", "white");
        ballRef.current.setAttribute("stroke-width", "3");
        ballRef.current.setAttribute("r", "9");
        ballRef.current.setAttribute("opacity", "0");
        ballRef.current.classList.remove("ball-suspense");
      }

      animatingRef.current = idx;
      setAnimating(idx);
    },
    [revealed, revealModal]
  );

  // Drive animation with suspense easing
  useEffect(() => {
    if (animating === null) return;
    const pathEl = pathRefs.current[animating];
    if (!pathEl) return;

    const length = parseFloat(pathEl.style.strokeDasharray) || pathEl.getTotalLength();
    const startTime = performance.now();
    const idx = animating;

    const tick = (now: number) => {
      const raw = Math.min((now - startTime) / ANIM_DURATION, 1);
      const eased = suspenseEasing(raw);
      const drawnLength = length * eased;
      pathEl.style.strokeDashoffset = `${length - drawnLength}`;

      // Move ball via direct DOM — no React re-render per frame
      if (ballRef.current && drawnLength > 0) {
        try {
          const pt = pathEl.getPointAtLength(drawnLength);
          ballRef.current.setAttribute("cx", pt.x.toString());
          ballRef.current.setAttribute("cy", pt.y.toString());
          ballRef.current.setAttribute("opacity", "1");
        } catch { /* ignore */ }
      }

      // Suspense phase: ball nearly stops — add pulse
      if (ballRef.current) {
        if (raw >= 0.40 && raw < 0.80) {
          ballRef.current.classList.add("ball-suspense");
        } else {
          ballRef.current.classList.remove("ball-suspense");
        }
      }

      // Update status text via direct DOM — no re-render
      if (statusRef.current) {
        const name = truncate(playersRef.current[idx], 10);
        if (raw < 0.40) {
          statusRef.current.textContent = `⚡ ${name} 사다리 타는 중…`;
        } else if (raw < 0.80) {
          statusRef.current.textContent = `😱 과연 어디로…?!`;
        } else {
          statusRef.current.textContent = `🎯 결과 공개!!`;
        }
      }

      if (raw < 1) {
        animFrameRef.current = requestAnimationFrame(tick);
      } else {
        pathEl.style.strokeDasharray = "";
        pathEl.style.strokeDashoffset = "";
        if (ballRef.current) {
          ballRef.current.setAttribute("opacity", "0");
          ballRef.current.classList.remove("ball-suspense");
        }
        animFrameRef.current = null;
        animatingRef.current = null;

        pendingRevealRef.current = idx;
        setRevealModal({
          player: playersRef.current[idx],
          prize: prizesRef.current[resultsRef.current[idx]] ?? "?",
          color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
        });
        setAnimating(null);
      }
    };

    animFrameRef.current = requestAnimationFrame(tick);
    return () => {
      if (animFrameRef.current !== null) cancelAnimationFrame(animFrameRef.current);
    };
  }, [animating]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleModalClose = useCallback(() => {
    setRevealModal(null);
    if (pendingRevealRef.current !== null) {
      const idx = pendingRevealRef.current;
      pendingRevealRef.current = null;
      setRevealed((prev) => {
        const next = [...prev];
        next[idx] = true;
        return next;
      });
    }
  }, []);

  // Complete when all revealed
  useEffect(() => {
    if (phase !== "playing" || revealed.length === 0) return;
    if (revealed.every((v) => v)) {
      const t = setTimeout(() => {
        setPhase("complete");
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 5500);
      }, 400);
      return () => clearTimeout(t);
    }
  }, [revealed, phase]);

  const revealAll = useCallback(() => {
    cancelAnim();
    setRevealModal(null);
    pendingRevealRef.current = null;
    paths.forEach((_, i) => {
      const el = pathRefs.current[i];
      if (el) { el.style.strokeDasharray = ""; el.style.strokeDashoffset = ""; }
    });
    setAnimating(null);
    setRevealed(new Array(numPlayers).fill(true));
  }, [cancelAnim, paths, numPlayers]);

  const resetGame = useCallback(() => {
    cancelAnim();
    setRevealModal(null);
    setShowConfetti(false);
    pendingRevealRef.current = null;
    setPhase("setup");
  }, [cancelAnim]);

  if (phase === "setup") {
    return (
      <SetupPhase
        players={players} prizes={prizes}
        onPlayersChange={setPlayers} onPrizesChange={setPrizes}
        onStart={startGame}
      />
    );
  }

  const allRevealed = revealed.every((v) => v);
  const prizeOwners: number[] = new Array(numPlayers).fill(-1);
  results.forEach((endCol, pIdx) => {
    if (revealed[pIdx] || animating === pIdx) prizeOwners[endCol] = pIdx;
  });
  const isBlocked = animating !== null || revealModal !== null;

  return (
    <>
      <Confetti active={showConfetti} />
      {revealModal && <RevealModal info={revealModal} onClose={handleModalClose} />}

      {/* Screen dim during animation */}
      <div
        className="fixed inset-0 bg-black/35 z-30 pointer-events-none transition-opacity duration-700"
        style={{ opacity: animating !== null ? 1 : 0 }}
      />

      <div className="space-y-5 animate-fade-in relative">
        {/* Ladder board */}
        <div className={`bg-white dark:bg-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-700 shadow-sm p-4 ${ladderShake ? "animate-ladder-shake" : ""}`}>
          <div className="overflow-x-auto">
            <div style={{ minWidth: svgW, display: "flex", justifyContent: "center" }}>
              <svg
                width={svgW} height={svgH}
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="select-none block"
              >
                <defs>
                  <filter id="path-glow" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                  <filter id="ball-glow" x="-100%" y="-100%" width="400%" height="400%">
                    <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Column spotlight during animation */}
                {animating !== null && (
                  <rect
                    x={getX(animating) - COLUMN_WIDTH / 2} y={0}
                    width={COLUMN_WIDTH} height={svgH}
                    fill={PLAYER_COLORS[animating % PLAYER_COLORS.length]}
                    opacity={0.07} rx={10}
                  />
                )}

                {/* Vertical lines */}
                {Array.from({ length: numPlayers }).map((_, i) => (
                  <line key={i}
                    x1={getX(i)} y1={getY(0)} x2={getX(i)} y2={getY(NUM_ROWS)}
                    stroke="var(--ladder-line)" strokeWidth="2" strokeLinecap="round" />
                ))}

                {/* Rungs */}
                {rungs.map((row, rIdx) =>
                  row.map((has, cIdx) => has ? (
                    <line key={`r${rIdx}-c${cIdx}`}
                      x1={getX(cIdx)} y1={getY(rIdx + 1)} x2={getX(cIdx + 1)} y2={getY(rIdx + 1)}
                      stroke="var(--ladder-line)" strokeWidth="2" strokeLinecap="round" />
                  ) : null)
                )}

                {/* Player paths */}
                {paths.map((pd, i) => (
                  <path key={i}
                    ref={(el) => { pathRefs.current[i] = el; }}
                    d={buildPathD(pd.points)}
                    fill="none"
                    stroke={PLAYER_COLORS[i % PLAYER_COLORS.length]}
                    strokeWidth={animating === i ? 5.5 : 4.5}
                    strokeLinecap="round" strokeLinejoin="round"
                    opacity={revealed[i] || animating === i ? 0.92 : 0}
                    filter={animating === i ? "url(#path-glow)" : undefined}
                  />
                ))}

                {/* Moving ball — position updated via direct DOM */}
                <circle ref={ballRef} r="9" cx="0" cy="0"
                  fill="#fff" opacity="0" filter="url(#ball-glow)" />

                {/* Player labels */}
                {players.map((name, i) => {
                  const isActive = revealed[i] || animating === i;
                  const isClickable = !revealed[i] && !isBlocked;
                  const color = PLAYER_COLORS[i % PLAYER_COLORS.length];
                  const cx = getX(i);
                  return (
                    <g key={i}
                      onClick={() => isClickable && revealPlayer(i)}
                      style={{ cursor: isClickable ? "pointer" : "default" }}>
                      {isClickable && (
                        <rect x={cx - 34} y={6} width={68} height={34} rx={10}
                          fill="none" stroke={color} strokeWidth="2"
                          className="animate-idle-glow" />
                      )}
                      <rect x={cx - 31} y={9} width={62} height={28} rx={8}
                        fill={isActive ? color : "var(--label-bg)"}
                        style={{ transition: "fill 0.25s" }} />
                      <text x={cx} y={27} textAnchor="middle" fontSize="11" fontWeight="700"
                        fill={isActive ? "#ffffff" : "var(--label-text)"}
                        style={{ fontFamily: "var(--font-geist-sans, sans-serif)" }}>
                        {truncate(name)}
                      </text>
                    </g>
                  );
                })}

                {/* Prize labels */}
                {Array.from({ length: numPlayers }).map((_, col) => {
                  const ownerIdx = prizeOwners[col];
                  const hasOwner = ownerIdx >= 0;
                  const color = hasOwner ? PLAYER_COLORS[ownerIdx % PLAYER_COLORS.length] : undefined;
                  const cx = getX(col);
                  return (
                    <g key={col}>
                      <rect x={cx - 31} y={bottomY + 7} width={62} height={28} rx={8}
                        fill={color || "var(--label-bg)"}
                        style={{ transition: "fill 0.35s ease" }} />
                      <text x={cx} y={bottomY + 25} textAnchor="middle" fontSize="11" fontWeight="700"
                        fill={color ? "#ffffff" : "var(--label-text)"}
                        style={{ fontFamily: "var(--font-geist-sans, sans-serif)" }}>
                        {truncate(prizes[col] ?? "")}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Status — updated via ref during rAF, React-controlled otherwise */}
          <div className="mt-3 text-center text-sm font-medium min-h-[22px]">
            {animating !== null ? (
              <span ref={statusRef} className="text-indigo-500 dark:text-indigo-400">
                ⚡ {truncate(players[animating], 10)} 사다리 타는 중…
              </span>
            ) : !allRevealed ? (
              <span className="text-zinc-400 dark:text-zinc-500">
                이름을 클릭해서 운명을 확인하세요 ✨
              </span>
            ) : (
              <span className="text-zinc-400 dark:text-zinc-500">모두 완료!</span>
            )}
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap gap-3 justify-center">
          {!allRevealed && phase === "playing" && (
            <button onClick={revealAll} disabled={isBlocked}
              className="px-6 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white font-medium transition-colors">
              전체 공개
            </button>
          )}
          <button onClick={startGame} disabled={animating !== null}
            className="px-6 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-600 disabled:opacity-50 text-zinc-700 dark:text-zinc-300 font-medium transition-colors">
            다시 섞기 🔀
          </button>
          <button onClick={resetGame}
            className="px-6 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-600 text-zinc-700 dark:text-zinc-300 font-medium transition-colors">
            처음으로
          </button>
        </div>

        {/* Final results */}
        {phase === "complete" && (
          <div className="bg-white dark:bg-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-700 p-5 animate-fade-in">
            <h2 className="text-lg font-bold text-center text-zinc-900 dark:text-zinc-100 mb-4">
              🎉 최종 결과
            </h2>
            <div className="space-y-2">
              {players.map((name, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl"
                  style={{ backgroundColor: PLAYER_COLORS[i % PLAYER_COLORS.length] + "1a" }}>
                  <div className="flex items-center gap-3">
                    <div className="w-1.5 h-8 rounded-full flex-shrink-0"
                      style={{ backgroundColor: PLAYER_COLORS[i % PLAYER_COLORS.length] }} />
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">{name}</span>
                  </div>
                  <span className="font-bold text-base"
                    style={{ color: PLAYER_COLORS[i % PLAYER_COLORS.length] }}>
                    {prizes[results[i]] ?? "?"}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex gap-3 justify-center mt-5">
              <button onClick={startGame}
                className="px-6 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-medium transition-colors">
                다시 하기
              </button>
              <button onClick={resetGame}
                className="px-6 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-600 text-zinc-700 dark:text-zinc-300 font-medium transition-colors">
                새 게임
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
