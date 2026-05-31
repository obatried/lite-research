# lite-research

A lean web-research workflow for [Claude Code](https://claude.com/claude-code). You ask
a question; it splits it into a few angles, sends one agent off to search + actually read
sources for each, then merges everything into a single cited answer.

It's a deliberately smaller stand-in for Claude Code's built-in `deep-research`. That one
is great when you genuinely need adversarial fact-checking, but it fans out **20–90+
agents** and inherits whatever model you're on — so a quick "which library should I use"
question can quietly turn into a big Opus bill. `lite-research` keeps the useful spine
(scope → search → read → synthesize), drops the multi-vote verification, and **pins every
agent to Sonnet** so a research fan-out can never silently run on Opus. About 6 agents
total.

Use it for the everyday stuff: comparing tools, checking how an API actually behaves,
landscape scans, "what's the current best practice for X." Reach back for `deep-research`
when the claims are high-stakes and contested.

## Install

It's one file. Drop it into your workflows directory:

```sh
curl -o ~/.claude/workflows/lite-research.js \
  https://raw.githubusercontent.com/obatried/lite-research/main/lite-research.js
```

(or just clone this repo and copy `lite-research.js` there).

## Use

From inside Claude Code, run it as a workflow and pass your question as `args`:

```
Workflow({ name: "lite-research", args: "Which open-source vector DB should I use for a small RAG app in 2026?" })
```

It returns a tight, decision-first answer with inline source URLs, and flags anything
only one source backed up or where sources disagreed. If every angle's searches come up
empty, it tells you that plainly instead of writing confident, citation-free prose.

## How it works

```
your question
  → Scope        one agent splits it into 3–4 distinct, non-overlapping angles
  → Research     one agent per angle (in parallel): 1–2 searches, fetch + READ the
                 2–3 best sources, return concrete claims + the URL each came from
  → Synthesize   one agent merges the angle findings into a direct, cited answer
```

Every step is pinned to Sonnet. The research agents are told to prefer primary sources
(official docs, the actual repo, release notes) over blog summaries, and to note dates
where freshness matters.

## Notes

- Needs whatever web-search/fetch tooling your Claude Code setup already has — it doesn't
  ship its own search key.
- Scrappy by design: it's a fast first pass, not a literature review.
- Want a different number of angles or a different model? It's ~100 lines — edit the
  `ANGLES` and `M` constants at the top.

MIT licensed. Built by [@obatried](https://github.com/obatried).
