/**
 * AI agent integration interfaces (Phase 6). Studio does NOT implement the
 * agents — it defines how JARED, JASPER, IRIS, FORGE (or any model endpoint)
 * connect, and what they are allowed to do.
 *
 * Nothing here calls a model. The Agents panel reports "not connected" until
 * an endpoint adapter is implemented and configured.
 */

export type AgentId = 'jared' | 'jasper' | 'iris' | 'forge' | string;

export interface AgentDef {
    id: AgentId;
    name: string;
    role: string;
}

export const AGENTS: AgentDef[] = [
    { id: 'jared', name: 'JARED', role: 'Orchestration, scientific reasoning, research, invention' },
    { id: 'jasper', name: 'JASPER', role: 'Software engineering, debugging, compilers, firmware' },
    { id: 'iris', name: 'IRIS', role: 'Authorized security research and analysis' },
    { id: 'forge', name: 'FORGE', role: 'Visualization, 3D assets, rendering' }
];

/** How an agent is reached. Adapters will exist per kind. */
export type EndpointKind = 'openai-compatible' | 'mcp' | 'local';

export interface AgentEndpoint {
    agent: AgentId;
    kind: EndpointKind;
    url: string;       // e.g. http://jared.tailnet:8080/v1 — never sent anywhere else
    model?: string;
    /** Name of an OS keychain entry, never the secret itself. */
    keyRef?: string;
}

/**
 * Permission scopes an agent may be granted per project. Anything that writes,
 * executes or touches hardware is a separate scope and must be confirmed by
 * the user at call time; scopes are never inferred.
 */
export type Scope =
    | 'project.read'
    | 'project.write'      // edits are proposed as diffs, applied only after review
    | 'terminal.exec'
    | 'sim.run'
    | 'hardware.control';  // additionally requires the Lab safety interlock

export const CONFIRM_ALWAYS: Scope[] = ['project.write', 'terminal.exec', 'hardware.control'];

/** Every tool call an agent makes is recorded; the audit log is append-only. */
export interface AuditEntry {
    time: string;
    agent: AgentId;
    tool: string;
    scope: Scope;
    args: unknown;
    approved: boolean;
    result?: 'ok' | 'error' | 'denied';
}

/** Tags used to keep provenance visible everywhere results are shown. */
export type Provenance = 'assumption' | 'theory' | 'simulation' | 'ai-suggestion' | 'measurement';
