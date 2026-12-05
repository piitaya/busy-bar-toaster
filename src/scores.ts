export type Scores = { best: number; toasts: number; burnt: number };

export type ScoreStore = { load(): Scores; save(scores: Scores): void };

export const emptyScores = (): Scores => ({ best: 0, toasts: 0, burnt: 0 });

export function readScores(text: string | null): Scores {
  if (!text) return emptyScores();
  try {
    const raw = JSON.parse(text) as Partial<Record<keyof Scores, unknown>>;
    return { best: Number(raw.best) || 0, toasts: Number(raw.toasts) || 0, burnt: Number(raw.burnt) || 0 };
  } catch {
    return emptyScores();
  }
}
