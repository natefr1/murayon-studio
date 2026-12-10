# AI integration (Phase 6 design)

Status: **interfaces only** (`packages/murayon-core/src/common/agents.ts`). No model is called in MK1; the Agents panel shows every agent as *Not connected*.

## Principles

1. Studio does not contain the agents. JARED, JASPER, IRIS and FORGE run on infrastructure Nathan controls (e.g. the JARED server over Tailscale). Studio is a client.
2. Model-agnostic transport: OpenAI-compatible HTTP, MCP, or local process.
3. Agents act only through Studio tools with declared scopes. No raw shell, no direct filesystem.
4. Every tool call is audited (append-only log in the user data dir), and results carry provenance (`ai-suggestion`) until verified.

## Endpoint configuration (planned setting `murayon.ai.endpoints`)

```json
[{ "agent": "jared", "kind": "openai-compatible", "url": "http://jared.tailnet:8080/v1", "model": "qwen2.5-72b", "keyRef": "murayon/jared" }]
```

Secrets are stored in the OS keychain; settings hold only the reference.

## Scopes

| Scope | Meaning | Confirmation |
|---|---|---|
| `project.read` | read files and manifest of the open project | granted per project |
| `project.write` | propose edits — shown as a diff, applied only after review | every time |
| `terminal.exec` | run a command in a visible terminal | every time |
| `sim.run` | queue a simulation job | per job |
| `hardware.control` | send commands to lab devices | every time + Lab interlock armed |

## Tools Studio will expose (MCP server inside Studio)

`project.manifest`, `files.read`, `files.search`, `edit.propose`, `sim.configure`, `sim.run`, `sim.results`, `research.append` — each validated against a JSON schema before execution.

## Candidate implementation

Theia's AI framework (`@theia/ai-core`, `ai-chat`, `ai-openai`, `ai-ollama`, `ai-mcp`, all 1.77.1, EPL-2.0) already provides chat UI, model abstraction, OpenAI-compatible and Ollama providers and MCP client support. Phase 6 starts with a spike: build the four agents as Theia AI agents bound to Nathan's endpoints, with MURAYON scopes and audit layered on top.
