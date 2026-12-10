/** Competency ids used by lessons, and role rubrics for Career Readiness (curriculum doc §19). */
export const COMPETENCIES: Record<string, string> = {
    'logic': 'Programming logic', 'data-repr': 'Data representation', 'functions': 'Functions', 'collections': 'Collections',
    'oop': 'Object-oriented design', 'types': 'Type systems', 'memory': 'Memory management', 'errors': 'Error handling',
    'files': 'Files and I/O', 'concurrency': 'Concurrency', 'networking': 'Networking', 'testing': 'Testing',
    'git': 'Git', 'shell': 'Shell and Linux', 'sql': 'Databases and SQL', 'web': 'Web interfaces', 'frontend': 'Frontend engineering',
    'backend': 'Backend and APIs', 'security': 'Security', 'performance': 'Performance', 'dsa': 'Data structures',
    'algorithms': 'Algorithms', 'systems': 'Systems programming', 'architecture': 'Architecture', 'debugging': 'Debugging',
    'language-design': 'Language engineering', 'mobile': 'Mobile and native apps', 'scripting': 'Embedded scripting',
    'communication': 'Technical communication'
};

export interface Role { id: string; title: string; needs: string[]; }

export const ROLES: Role[] = [
    { id: 'jr-python', title: 'Junior Python Developer', needs: ['logic', 'functions', 'collections', 'oop', 'errors', 'files', 'testing', 'git', 'sql', 'debugging'] },
    { id: 'jr-backend', title: 'Junior Backend Engineer', needs: ['backend', 'sql', 'concurrency', 'testing', 'security', 'networking', 'git', 'debugging'] },
    { id: 'fullstack', title: 'Full-Stack Developer', needs: ['web', 'frontend', 'backend', 'sql', 'types', 'testing', 'security', 'git'] },
    { id: 'frontend', title: 'Frontend Engineer', needs: ['web', 'frontend', 'types', 'performance', 'testing'] },
    { id: 'systems', title: 'Systems Software Engineer', needs: ['memory', 'systems', 'concurrency', 'performance', 'debugging', 'shell', 'dsa'] },
    { id: 'mobile', title: 'Mobile Application Developer', needs: ['mobile', 'types', 'concurrency', 'networking', 'testing'] },
    { id: 'ai-eval', title: 'AI Software Evaluator', needs: ['debugging', 'testing', 'algorithms', 'communication', 'security', 'logic'] },
    { id: 'game', title: 'Game Developer', needs: ['memory', 'performance', 'scripting', 'oop', 'algorithms'] },
    { id: 'devops', title: 'DevOps Engineer', needs: ['shell', 'networking', 'security', 'git', 'systems'] },
    { id: 'compiler', title: 'Compiler Engineer', needs: ['language-design', 'dsa', 'algorithms', 'memory', 'types'] }
];

/** Rubric coverage, not a hiring probability: average mastery of the role's competencies. */
export function readiness(r: Role, scores: Record<string, number>): { pct: number; weakest: string[] } {
    const vals = r.needs.map(n => [n, scores[n] ?? 0] as const);
    const pct = Math.round(vals.reduce((p, [, v]) => p + v, 0) / vals.length);
    const weakest = [...vals].sort((a, b) => a[1] - b[1]).slice(0, 3).map(([n]) => n);
    return { pct, weakest };
}
