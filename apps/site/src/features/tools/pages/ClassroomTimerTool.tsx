import { Maximize2, Minimize2, Pause, Play, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ToolInfo } from '../catalog';
import { Check, Group, grid2, NumberInput, SmallButton, TextInput } from '../ui/fields';
import { ToolShell } from '../ui/ToolShell';
import { useSavedState } from '../ui/useSavedState';

type TimerInput = { minutes: number; seconds: number; label: string; sound: boolean };
const defaults = (): TimerInput => ({ minutes: 5, seconds: 0, label: 'Group work', sound: true });
const PRESETS = [1, 2, 3, 5, 10, 15, 20, 30];

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`;
}

function beep() {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.32);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch {
    /* audio not available */
  }
}

export default function ClassroomTimerTool({ tool }: { tool: ToolInfo }) {
  const [input, setInput, reset] = useSavedState<TimerInput>('classroom-timer', defaults);
  const set = (patch: Partial<TimerInput>) => setInput((p) => ({ ...p, ...patch }));
  const total = Math.max(1, Math.floor(input.minutes) * 60 + Math.floor(input.seconds));
  const [left, setLeft] = useState(total);
  const [running, setRunning] = useState(false);
  const [full, setFull] = useState(false);
  const endAt = useRef(0);
  const boxRef = useRef<HTMLDivElement>(null);

  // Settings change -> reset the clock (only while stopped).
  useEffect(() => {
    if (!running) setLeft(total);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const rem = (endAt.current - Date.now()) / 1000;
      if (rem <= 0) {
        setLeft(0);
        setRunning(false);
        if (input.sound) beep();
      } else setLeft(rem);
    }, 200);
    return () => window.clearInterval(id);
  }, [running, input.sound]);

  const start = useCallback(() => {
    const from = left <= 0 ? total : left;
    endAt.current = Date.now() + from * 1000;
    setLeft(from);
    setRunning(true);
  }, [left, total]);
  const pause = () => setRunning(false);
  const restart = () => {
    setRunning(false);
    setLeft(total);
  };
  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await boxRef.current?.requestFullscreen();
    } catch {
      /* fullscreen blocked: fall back to the in-page large view */
    }
  };
  useEffect(() => {
    const onFs = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (running) pause();
        else start();
      } else if (e.key === 'r' || e.key === 'R') restart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, start]);

  const pct = Math.max(0, Math.min(1, left / total));
  const done = left <= 0;
  const warn = !done && left <= Math.min(60, total * 0.2);

  const form = (
    <Group title="Timer" action={<SmallButton onClick={reset}>Reset</SmallButton>}>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((m) => (
          <SmallButton key={m} onClick={() => set({ minutes: m, seconds: 0 })}>
            {m} min
          </SmallButton>
        ))}
      </div>
      <div className={grid2}>
        <NumberInput
          id="ct-min"
          label="Minutes"
          value={input.minutes}
          min={0}
          max={180}
          onChange={(v) => set({ minutes: v })}
        />
        <NumberInput
          id="ct-sec"
          label="Seconds"
          value={input.seconds}
          min={0}
          max={59}
          onChange={(v) => set({ seconds: v })}
        />
      </div>
      <TextInput
        id="ct-label"
        label="Label on screen (optional)"
        value={input.label}
        onChange={(v) => set({ label: v })}
      />
      <Check
        id="ct-sound"
        label="Play a sound when time is up"
        checked={input.sound}
        onChange={(v) => set({ sound: v })}
      />
      <p className="text-xs text-zinc-500">
        Shortcuts: Space starts or pauses, R resets. Use full screen on the projector or smart
        board.
      </p>
    </Group>
  );

  const output = (
    <div
      ref={boxRef}
      className={`flex flex-col items-center justify-center rounded-2xl border p-6 text-center transition-colors ${
        done
          ? 'border-rose-300 bg-rose-50'
          : warn
            ? 'border-amber-300 bg-amber-50'
            : 'border-zinc-200 bg-white'
      } ${full ? 'h-screen w-screen rounded-none' : 'min-h-[360px]'}`}
      data-testid="classroom-timer"
    >
      {input.label.trim() ? (
        <p className={`font-semibold text-zinc-700 ${full ? 'text-4xl' : 'text-xl'}`}>
          {input.label}
        </p>
      ) : null}
      <p
        className={`my-4 font-mono font-bold tabular-nums leading-none ${done ? 'text-rose-600' : warn ? 'text-amber-600' : 'text-zinc-900'} ${
          full ? 'text-[22vw]' : 'text-7xl sm:text-8xl'
        }`}
        role="timer"
        aria-live="off"
        data-testid="timer-display"
      >
        {done ? "Time's up!" : formatClock(left)}
      </p>
      <div
        className={`h-3 overflow-hidden rounded-full bg-zinc-200 ${full ? 'w-3/4' : 'w-full max-w-md'}`}
      >
        <div
          className={`h-full ${done ? 'bg-rose-500' : warn ? 'bg-amber-500' : 'bg-indigo-600'}`}
          style={{ width: `${pct * 100}%` }}
        />
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {running ? (
          <button
            type="button"
            onClick={pause}
            className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-5 py-2.5 font-semibold text-white"
          >
            <Pause className="h-4 w-4" aria-hidden /> Pause
          </button>
        ) : (
          <button
            type="button"
            onClick={start}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700"
          >
            <Play className="h-4 w-4" aria-hidden /> {left < total && !done ? 'Resume' : 'Start'}
          </button>
        )}
        <button
          type="button"
          onClick={restart}
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 py-2.5 font-semibold text-zinc-800"
        >
          <RotateCcw className="h-4 w-4" aria-hidden /> Reset
        </button>
        <button
          type="button"
          onClick={toggleFull}
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 py-2.5 font-semibold text-zinc-800"
        >
          {full ? (
            <Minimize2 className="h-4 w-4" aria-hidden />
          ) : (
            <Maximize2 className="h-4 w-4" aria-hidden />
          )}{' '}
          {full ? 'Exit full screen' : 'Full screen'}
        </button>
      </div>
    </div>
  );

  return <ToolShell tool={tool} form={form} output={output} />;
}
