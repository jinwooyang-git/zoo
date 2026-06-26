import LadderGame from "@/components/LadderGame";
import ThemeToggle from "@/components/ThemeToggle";

export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 transition-colors">
      <header className="sticky top-0 z-50 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-sm border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🪜</span>
            <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
              사다리타기
            </h1>
          </div>
          <ThemeToggle />
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-8">
        <LadderGame />
      </main>
    </div>
  );
}
