import { Card as FsrsCard, Grade, Rating, createEmptyCard, fsrs } from 'ts-fsrs';

/** Spaced review on FSRS (same scheduler as Japanese Mastery). Cards are stored as JSON. */
const f = fsrs({ enable_fuzz: true, request_retention: 0.9 });

export type Grade4 = 'again' | 'hard' | 'good' | 'easy';
const G: Record<Grade4, Grade> = { again: Rating.Again, hard: Rating.Hard, good: Rating.Good, easy: Rating.Easy };

export function newCard(now = new Date()): FsrsCard {
    return createEmptyCard(now);
}

export function revive(raw: unknown): FsrsCard {
    const c = { ...(raw as Record<string, unknown>) } as unknown as FsrsCard;
    c.due = new Date(c.due);
    if (c.last_review) { c.last_review = new Date(c.last_review); }
    return c;
}

export function grade(card: FsrsCard, g: Grade4, now = new Date()): FsrsCard {
    return f.next(card, now, G[g]).card;
}

export function isDue(card: FsrsCard, now = new Date()): boolean {
    return card.due.getTime() <= now.getTime();
}
