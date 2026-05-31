export const meta = {
  name: 'lite-research',
  description: 'Lean web research — scope into a few angles, one Sonnet agent per angle does search+fetch+read, then synthesize a cited answer. NO adversarial verify. ~6 agents, Sonnet-only.',
  whenToUse: 'DEFAULT for tool/library/vendor/how-to/landscape research. Use this INSTEAD of the built-in `deep-research` skill, which is uneditable and fans out 23–97 agents on the inherited (often Opus) model. Only reach for deep-research when the user explicitly needs adversarial fact-checking of high-stakes, contestable claims.',
  phases: [
    { title: 'Scope', detail: 'decompose the question into 3-4 distinct angles' },
    { title: 'Research', detail: 'one Sonnet agent per angle: 1-2 searches, fetch + READ the 2-3 best sources, extract concrete findings with URLs' },
    { title: 'Synthesize', detail: 'merge angle findings into a direct, cited answer' },
  ],
}

// Replacement for the built-in deep-research harness. Same useful spine
// (scope → search → fetch → synthesize) minus the agent-eating 3-vote verify.
// Every agent is pinned to Sonnet so a research fan-out can NEVER silently
// inherit Opus. Question is passed via Workflow({name:'lite-research', args:'<question>'}).

const ANGLES = 4
const M = 'sonnet'

const SCOPE_SCHEMA = {
  type: 'object',
  required: ['angles'],
  properties: {
    angles: {
      type: 'array', minItems: 3, maxItems: 4,
      items: {
        type: 'object',
        required: ['label', 'query'],
        properties: {
          label: { type: 'string' },
          query: { type: 'string' },
        },
      },
    },
  },
}

const FINDINGS_SCHEMA = {
  type: 'object',
  required: ['angle', 'findings'],
  properties: {
    angle: { type: 'string' },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        required: ['claim', 'url'],
        properties: {
          claim: { type: 'string', minLength: 1 },
          url: { type: 'string', minLength: 1 },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
        },
      },
    },
  },
}

// Normalize the incoming question. Most callers pass a string, but be robust
// to objects (stringify) and to circular/BigInt values that would throw.
let question
if (typeof args === 'string') question = args
else if (args == null) question = ''
else { try { question = JSON.stringify(args) } catch { question = String(args) } }
question = (question || '').trim()

if (!question) {
  return 'lite-research: no question provided. Invoke with ' +
    'Workflow({ name: "lite-research", args: "<your research question>" }).'
}

phase('Scope')
const scope = await agent(
  `You are scoping a research question into ${ANGLES} distinct, non-overlapping search angles.\n\n` +
  `QUESTION:\n${question}\n\n` +
  `Return ${ANGLES} angles. Each angle: a short label and a concrete web-search query string. ` +
  `Angles should cover genuinely different facets, not rephrasings of the same search.`,
  { model: M, schema: SCOPE_SCHEMA, label: 'scope', phase: 'Scope' }
)

phase('Research')
const findings = await parallel(
  scope.angles.map(a => () =>
    agent(
      `Research this angle of the question: "${a.label}".\n` +
      `Suggested search query: ${a.query}\n\n` +
      `Overall question for context:\n${question}\n\n` +
      `Do this: run 1-2 web searches, pick the 2-3 most authoritative/current sources, ` +
      `FETCH and actually READ them (don't trust snippets), then return concrete findings. ` +
      `Each finding = a specific factual claim + the source URL it came from + a confidence ` +
      `(high/medium/low). Prefer primary sources (official docs, the actual repo/source code, ` +
      `release notes) over blog summaries. Note freshness/dates where they matter.`,
      { model: M, schema: FINDINGS_SCHEMA, label: `research:${a.label}`, phase: 'Research' }
    )
  )
)

// Don't synthesize from nothing. If every angle failed or came back with no
// sourced findings, say so plainly rather than letting the model write
// confident, citation-free prose.
const sourced = findings.filter(Boolean)
const hasEvidence = sourced.some(
  r => Array.isArray(r.findings) && r.findings.some(f => f && f.url)
)
if (!hasEvidence) {
  return `lite-research: couldn't gather sourced evidence for "${question}". ` +
    `All ${scope.angles.length} research angles came back empty — searches may have ` +
    `failed, or the topic is too obscure for a quick pass. Re-run, or use the ` +
    `deep-research skill for a heavier sweep.`
}

phase('Synthesize')
const report = await agent(
  `Synthesize these per-angle research findings into a direct, decision-ready answer.\n\n` +
  `ORIGINAL QUESTION:\n${question}\n\n` +
  `FINDINGS (JSON):\n${JSON.stringify(sourced, null, 2)}\n\n` +
  `Write a tight report that ANSWERS the question (don't just list findings). Lead with the ` +
  `bottom-line recommendation, then the evidence. Cite source URLs inline. Flag any claim that ` +
  `only one source supported or where sources disagreed. If the findings are thin on something ` +
  `the question asked, say so explicitly rather than papering over it.`,
  { model: M, label: 'synthesize', phase: 'Synthesize' }
)

return report
