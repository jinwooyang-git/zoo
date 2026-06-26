"use client";

import { useState, useRef, useEffect, useCallback } from "react";

// ─── Constants ────────────────────────────────────────────────────────────────
const NUM_ROWS = 15;
const COLUMN_WIDTH = 80;
const ROW_HEIGHT = 32;
const PADDING_X = 55;
const PADDING_TOP = 72;
const PADDING_BOTTOM = 72;
const MIN_PLAYERS = 2;
const MAX_PLAYERS = 8;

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

interface Point {
  x: number;
  y: number;
}

interface PathData {
  points: Point[];
  endCol: number;
}

// ─── Helpers ───────────────────────────────────────────────────────────────────
function getX(col: number): number {
  return PADDING_X + col * COLUMN_WIDTH;
}

function getY(row: number): number {
  return PADDING_TOP + row * ROW_HEIGHT;
}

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
      points.push({ x: getX(col), y: rungY });
      col++;
      points.push({ x: getX(col), y: rungY });
    } else if (col > 0 && rungs[r][col - 1]) {
      points.push({ x: getX(col), y: rungY });
      col--;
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

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function truncate(s: string, max = 6): string {
  return s.length > max ? s.slice(0, max) + "…" : s;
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
      {/* Players */}
      <div className="bg-white dark:bg-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-700 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-zinc-900 dark:text-zinc-100">참가자</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={removeSlot}
              disabled={players.length <= MIN_PLAYERS}
              className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-600 disabled:opacity-30 text-xl font-bold text-zinc-700 dark:text-zinc-300 transition-colors flex items-center justify-center"
            >
              −
            </button>
            <span className="w-6 text-center text-sm font-medium text-zinc-600 dark:text-zinc-400">
              {players.length}
            </span>
            <button
              onClick={addSlot}
              disabled={players.length >= MAX_PLAYERS}
              className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-600 disabled:opacity-30 text-xl font-bold text-zinc-700 dark:text-zinc-300 transition-colors flex items-center justify-center"
            >
              +
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {players.map((p, i) => (
            <div key={i} className="flex items-center gap-2">
              <div
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: PLAYER_COLORS[i % PLAYER_COLORS.length] }}
              />
              <input
                type="text"
                value={p}
                onChange={(e) => {
                  const next = [...players];
                  next[i] = e.target.value;
                  onPlayersChange(next);
                }}
                className={inputCls}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Prizes */}
      <div className="bg-white dark:bg-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-700 p-5">
        <h2 className="font-semibold text-zinc-900 dark:text-zinc-100 mb-4">결과 항목</h2>
        <div className="grid grid-cols-2 gap-2">
          {prizes.map((pr, i) => (
            <input
              key={i}
              type="text"
              value={pr}
              onChange={(e) => {
                const next = [...prizes];
                next[i] = e.target.value;
                onPrizesChange(next);
              }}
              className={inputCls}
            />
          ))}
        </div>
      </div>

      <button
        onClick={onStart}
        className="w-full py-3.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 active:bg-indigo-700 text-white font-semibold text-lg transition-colors shadow-sm"
      >
        사다리 생성하기 🪜
      </button>
    </div>
  );
}

// ─── Main Game Component ───────────────────────────────────────────────────────
export default function LadderGame() {
  const [phase, setPhase] = useState<GamePhase>("setup");
  const [players, setPlayers] = useState(["플레이어 1", "플레이어 2", "플레이어 3"]);
  const [prizes, setPrizes] = useState(["1등 🥇", "2등 🥈", "꽝 💀"]);
  const [rungs, setRungs] = useState<boolean[][]>([]);
  const [results, setResults] = useState<number[]>([]);
  const [paths, setPaths] = useState<PathData[]>([]);
  const [revealed, setRevealed] = useState<boolean[]>([]);
  const [animating, setAnimating] = useState<number | null>(null);

  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const animFrameRef = useRef<number | null>(null);
  const animatingRef = useRef<number | null>(null);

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
  }, []);

  const startGame = useCallback(() => {
    cancelAnim();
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
  }, [numPlayers, cancelAnim]);

  const revealPlayer = useCallback(
    (idx: number) => {
      if (animatingRef.current !== null || revealed[idx]) return;
      const pathEl = pathRefs.current[idx];
      if (!pathEl) return;
      const length = pathEl.getTotalLength();
      pathEl.style.strokeDasharray = `${length}`;
      pathEl.style.strokeDashoffset = `${length}`;
      animatingRef.current = idx;
      setAnimating(idx);
    },
    [revealed]
  );

  // Drive the animation
  useEffect(() => {
    if (animating === null) return;
    const pathEl = pathRefs.current[animating];
    if (!pathEl) return;

    const length =
      parseFloat(pathEl.style.strokeDasharray) || pathEl.getTotalLength();
    const duration = 1400;
    const startTime = performance.now();
    const idx = animating;

    const tick = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      pathEl.style.strokeDashoffset = `${length * (1 - easeOutCubic(progress))}`;
      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(tick);
      } else {
        pathEl.style.strokeDasharray = "";
        pathEl.style.strokeDashoffset = "";
        animFrameRef.current = null;
        animatingRef.current = null;
        setRevealed((prev) => {
          const next = [...prev];
          next[idx] = true;
          return next;
        });
        setAnimating(null);
      }
    };

    animFrameRef.current = requestAnimationFrame(tick);
    return () => {
      if (animFrameRef.current !== null) cancelAnimationFrame(animFrameRef.current);
    };
  }, [animating]);

  // Transition to complete when all revealed
  useEffect(() => {
    if (phase !== "playing" || revealed.length === 0) return;
    if (revealed.every((v) => v)) {
      const t = setTimeout(() => setPhase("complete"), 600);
      return () => clearTimeout(t);
    }
  }, [revealed, phase]);

  const revealAll = useCallback(() => {
    cancelAnim();
    paths.forEach((_, i) => {
      const el = pathRefs.current[i];
      if (el) {
        el.style.strokeDasharray = "";
        el.style.strokeDashoffset = "";
      }
    });
    setAnimating(null);
    setRevealed(new Array(numPlayers).fill(true));
  }, [cancelAnim, paths, numPlayers]);

  const resetGame = useCallback(() => {
    cancelAnim();
    setPhase("setup");
  }, [cancelAnim]);

  if (phase === "setup") {
    return (
      <SetupPhase
        players={players}
        prizes={prizes}
        onPlayersChange={setPlayers}
        onPrizesChange={setPrizes}
        onStart={startGame}
      />
    );
  }

  const allRevealed = revealed.every((v) => v);

  // For bottom labels: which player ends at each column (if revealed)?
  const prizeOwners: number[] = new Array(numPlayers).fill(-1);
  results.forEach((endCol, pIdx) => {
    if (revealed[pIdx] || animating === pIdx) prizeOwners[endCol] = pIdx;
  });

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Ladder board */}
      <div className="bg-white dark:bg-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-700 shadow-sm p-4">
        <div className="overflow-x-auto">
          <div style={{ minWidth: svgW, display: "flex", justifyContent: "center" }}>
            <svg
              width={svgW}
              height={svgH}
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="select-none block"
            >
              {/* Vertical lines */}
              {Array.from({ length: numPlayers }).map((_, i) => (
                <line
                  key={i}
                  x1={getX(i)} y1={getY(0)}
                  x2={getX(i)} y2={getY(NUM_ROWS)}
                  stroke="var(--ladder-line)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              ))}

              {/* Horizontal rungs */}
              {rungs.map((row, rIdx) =>
                row.map((hasRung, cIdx) =>
                  hasRung ? (
                    <line
                      key={`r${rIdx}-c${cIdx}`}
                      x1={getX(cIdx)} y1={getY(rIdx + 1)}
                      x2={getX(cIdx + 1)} y2={getY(rIdx + 1)}
                      stroke="var(--ladder-line)"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  ) : null
                )
              )}

              {/* Animated paths (always in DOM so refs stay valid) */}
              {paths.map((pd, i) => (
                <path
                  key={i}
                  ref={(el) => { pathRefs.current[i] = el; }}
                  d={buildPathD(pd.points)}
                  fill="none"
                  stroke={PLAYER_COLORS[i % PLAYER_COLORS.length]}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={revealed[i] || animating === i ? 0.88 : 0}
                />
              ))}

              {/* Player labels at top */}
              {players.map((name, i) => {
                const isActive = revealed[i] || animating === i;
                const isClickable = !revealed[i] && animating === null;
                const color = PLAYER_COLORS[i % PLAYER_COLORS.length];
                const cx = getX(i);
                return (
                  <g
                    key={i}
                    onClick={() => isClickable && revealPlayer(i)}
                    style={{ cursor: isClickable ? "pointer" : "default" }}
                  >
                    {/* Hover ring when clickable */}
                    {isClickable && (
                      <rect
                        x={cx - 33} y={7}
                        width={66} height={32}
                        rx={9}
                        fill="none"
                        stroke={color}
                        strokeWidth="1.5"
                        opacity={0.45}
                        className="transition-opacity hover:opacity-80"
                      />
                    )}
                    <rect
                      x={cx - 31} y={9}
                      width={62} height={28}
                      rx={8}
                      fill={isActive ? color : "var(--label-bg)"}
                    />
                    <text
                      x={cx} y={27}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill={isActive ? "#ffffff" : "var(--label-text)"}
                      style={{ fontFamily: "var(--font-geist-sans, sans-serif)" }}
                    >
                      {truncate(name)}
                    </text>
                  </g>
                );
              })}

              {/* Prize labels at bottom */}
              {Array.from({ length: numPlayers }).map((_, col) => {
                const ownerIdx = prizeOwners[col];
                const hasOwner = ownerIdx >= 0;
                const color = hasOwner
                  ? PLAYER_COLORS[ownerIdx % PLAYER_COLORS.length]
                  : undefined;
                const cx = getX(col);
                return (
                  <g key={col}>
                    <rect
                      x={cx - 31} y={bottomY + 7}
                      width={62} height={28}
                      rx={8}
                      fill={color || "var(--label-bg)"}
                      style={{ transition: "fill 0.3s ease" }}
                    />
                    <text
                      x={cx} y={bottomY + 25}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill={color ? "#ffffff" : "var(--label-text)"}
                      style={{ fontFamily: "var(--font-geist-sans, sans-serif)" }}
                    >
                      {truncate(prizes[col] ?? "")}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Status */}
        <div className="mt-3 text-center text-sm min-h-[20px]">
          {animating !== null ? (
            <span className="text-indigo-500 dark:text-indigo-400 animate-pulse">
              {truncate(players[animating], 10)}이(가) 사다리를 타는 중…
            </span>
          ) : !allRevealed ? (
            <span className="text-zinc-400 dark:text-zinc-500">
              이름을 클릭하면 사다리를 타요!
            </span>
          ) : (
            <span className="text-zinc-400 dark:text-zinc-500">모두 완료!</span>
          )}
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap gap-3 justify-center">
        {!allRevealed && phase === "playing" && (
          <button
            onClick={revealAll}
            disabled={animating !== null}
            className="px-6 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 text-white font-medium transition-colors"
          >
            전체 공개
          </button>
        )}
        <button
          onClick={startGame}
          disabled={animating !== null}
          className="px-6 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-600 disabled:opacity-50 text-zinc-700 dark:text-zinc-300 font-medium transition-colors"
        >
          다시 섞기 🔀
        </button>
        <button
          onClick={resetGame}
          className="px-6 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-600 text-zinc-700 dark:text-zinc-300 font-medium transition-colors"
        >
          처음으로
        </button>
      </div>

      {/* Results panel */}
      {phase === "complete" && (
        <div
          className="bg-white dark:bg-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-700 p-5 animate-fade-in"
        >
          <h2 className="text-lg font-bold text-center text-zinc-900 dark:text-zinc-100 mb-4">
            🎉 최종 결과
          </h2>
          <div className="space-y-2">
            {players.map((name, i) => (
              <div
                key={i}
                className="flex items-center justify-between p-3 rounded-xl"
                style={{
                  backgroundColor: PLAYER_COLORS[i % PLAYER_COLORS.length] + "1a",
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-1.5 h-8 rounded-full flex-shrink-0"
                    style={{ backgroundColor: PLAYER_COLORS[i % PLAYER_COLORS.length] }}
                  />
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">{name}</span>
                </div>
                <span
                  className="font-bold text-base"
                  style={{ color: PLAYER_COLORS[i % PLAYER_COLORS.length] }}
                >
                  {prizes[results[i]] ?? "?"}
                </span>
              </div>
            ))}
          </div>
          <div className="flex gap-3 justify-center mt-5">
            <button
              onClick={startGame}
              className="px-6 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white font-medium transition-colors"
            >
              다시 하기
            </button>
            <button
              onClick={resetGame}
              className="px-6 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-600 text-zinc-700 dark:text-zinc-300 font-medium transition-colors"
            >
              새 게임
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
