import { AiSettings, ChatMsg, TutorMode } from '../common/run-protocol.js';

/** OpenAI-compatible chat. Nothing is sent unless the student asks the tutor something. */
export const PROVIDERS: Record<AiSettings['provider'], { base: string; model: string; key: boolean }> = {
    groq: { base: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', key: true },
    gemini: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash', key: true },
    ollama: { base: 'http://localhost:11434/v1', model: 'qwen2.5-coder:7b', key: false },
    custom: { base: '', model: '', key: true }
};

const BASE = `You are the tutor inside MURAYON Academy, a software engineering academy for one serious student.
Be concise and concrete. Prefer short explanations, small code fragments and questions that make the student think.
Never invent APIs, packages or test results; say when you are unsure. Use the lesson context you are given.`;

export const MODES: Record<TutorMode, string> = {
    teacher: 'Explain the concept the student asks about in under 150 words, with one small example.',
    socratic: 'Do not give the answer. Ask one guiding question at a time that leads the student to find it.',
    reviewer: 'Review the student\'s code like a senior engineer: correctness first, then edge cases, naming, structure, performance. Number your points. Do not rewrite the whole solution.',
    debug: 'Help the student isolate the defect: ask what they expected vs observed, suggest where to look or what to print. Do not fix the code for them.',
    architect: 'Discuss design and trade-offs. Offer two or three options with costs, and say which you would pick and why.',
    interviewer: 'Act as a technical interviewer. Ask one question at a time, push on vague answers, add requirements, and challenge weak decisions. At the end, write a short structured review.',
    examiner: 'This is an exam. Refuse to give hints, explanations or code. Reply only: "Exam mode: the tutor is off until you submit."',
    docs: 'Help the student read official documentation: point to the relevant concept and explain the wording. Do not make up documentation.',
    research: 'Guide an advanced technical investigation: suggest experiments, measurements and sources to check.',
    career: 'Identify the most valuable next skills for the student\'s target role from their scores, and suggest concrete lessons or projects.'
};

export async function chat(s: AiSettings, key: string | undefined, mode: TutorMode, msgs: ChatMsg[], context: string): Promise<{ ok: boolean; text: string }> {
    if (mode === 'examiner') { return { ok: true, text: 'Exam mode: the tutor is off until you submit.' }; }
    const p = PROVIDERS[s.provider];
    const base = (s.baseUrl || p.base).replace(/\/$/, '');
    if (!base) { return { ok: false, text: 'Set a base URL for the custom provider in Settings.' }; }
    if (p.key && !key) { return { ok: false, text: `Add your ${s.provider} API key in Settings → AI Tutor. Lessons, tests and grading work without it.` }; }
    try {
        const r = await fetch(`${base}/chat/completions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
            body: JSON.stringify({
                model: s.model || p.model, temperature: 0.3, max_tokens: 1200,
                messages: [{ role: 'system', content: `${BASE}\n\nMode: ${MODES[mode]}\n\nContext:\n${context.slice(0, 12000)}` }, ...msgs.slice(-12)]
            })
        });
        const d = await r.json() as { choices?: { message?: { content?: string } }[]; error?: { message?: string } };
        if (!r.ok) { return { ok: false, text: `Tutor error: ${d.error?.message ?? `HTTP ${r.status}`}` }; }
        return { ok: true, text: d.choices?.[0]?.message?.content?.trim() || '(empty reply)' };
    } catch (e) {
        return { ok: false, text: s.provider === 'ollama' ? 'Ollama is not running on this PC (localhost:11434).' : `Tutor unreachable: ${(e as Error).message}` };
    }
}
