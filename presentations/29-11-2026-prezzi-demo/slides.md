---
theme: syv
themeConfig:
  preset: night
  logo:
    paper: /prezzi-wordmark-light.svg
    night: /prezzi-wordmark-dark.svg
addons:
  - '@syv/slidev-blocks'
title: prezzi
audience: true
colorSchema: dark
fonts:
  sans: Raleway
  serif: Fraunces
  mono: JetBrains Mono
  provider: google
  weights: '300,400,500,600,700'
highlighter: shiki
transition: fade
aspectRatio: 16/9
canvasWidth: 1280
drawings:
  persist: false
defaults:
  layout: default
layout: default
---

<div class="deck-cover is-mark">
  <div class="cover-mark"><PrezziMark /></div>
  <h1 class="deck-title">Decks for the <em>agentic era</em></h1>
</div>

<!--
- Every slide after this one comes from a talk given with prezzi, translated to English
- Click through, or open the deck locally and change any of it
-->

---
title: One text file
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="quiet">
      <div class="quiet-text">Every word in this deck lives in <em>one text file</em></div>
      <div class="quiet-visual"><SourceEdit /></div>
    </div>
  </div>
</div>

<!--
- Slides are HTML in slides.md, so an agent can write them and git can diff them
- The visual editor writes every edit back to the same file
-->

---
title: A fluid phase
source: "Fluid phase · Utterback & Abernathy, A dynamic model of process and product innovation (1975)"
---

<div class="frame-shell">
  <div class="frame-content is-centred">
    <div><FluidPhase /></div>
  </div>
</div>

<!--
- Utterback and Abernathy: new industries start fluid. Many designs compete, then one wins
- AI since 2012: techniques appear, die, come back and merge
- Maybe it converges. Note the question mark
- The drawing is a deck component: graphics computed from data, animated in CSS
-->

---
title: LinkedIn
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="visual-split">
      <div class="statement">
        <div class="statement-text">The only thing faster than light is how fast people on LinkedIn become <em>AI experts</em></div>
      </div>
      <div class="visual-side"><Lightning /></div>
    </div>
  </div>
</div>

<!--
- A joke, but it is the point: the most certain voices know the least
-->

---
title: AI Doesn't Matter
source: "Nicholas G. Carr, IT Doesn't Matter, Harvard Business Review, May 2003."
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="solo" style="--z: 1.1">
      <CarrCover :split="$clicks >= 1">
        <template #ai><div class="cc-mast">Your essay · 2026</div><div class="cc-title"><em>AI</em> <span>Doesn't Matter</span></div><div class="cc-by">You</div></template>
        <template #it><div class="cc-mast">Harvard Business Review · May 2003</div><div class="cc-title">IT Doesn't Matter</div><div class="cc-by">Nicholas G. Carr</div></template>
      </CarrCover>
    </div>
    <div v-click class="hidden" />
  </div>
</div>

<!--
- Carr: when everyone has the same technology, it stops being an advantage. It becomes infrastructure
- [click] The same is happening to AI. The question is not whether you have it, but what happens when everyone does
- Both covers are HTML in slides.md: change the byline
-->

---
title: Which ones are made up?
---

<div class="frame-shell">
  <div class="frame-content">
    <GovTerms :reveal="$clicks >= 1">
      <span class="pk-word">EvalOps</span>
      <span class="pk-word">MLOps</span>
      <span class="pk-word">LLMOps</span>
      <span class="pk-word is-poke">Compliance graph</span>
      <span class="pk-word">AgentOps</span>
      <span class="pk-word">ModelOps</span>
      <span class="pk-word">DataOps</span>
      <span class="pk-word">FinOps</span>
      <span class="pk-word">Guardrails</span>
      <span class="pk-word">Red teaming</span>
      <span class="pk-word">Model card</span>
      <span class="pk-word">Golden dataset</span>
      <span class="pk-word">Eval harness</span>
      <span class="pk-word">LLM-as-judge</span>
      <span class="pk-word">Human-in-the-loop</span>
      <span class="pk-word">Human-on-the-loop</span>
      <span class="pk-word is-poke">Governance lakehouse</span>
      <span class="pk-word">Observability</span>
      <span class="pk-word">Drift</span>
      <span class="pk-word">DPIA</span>
      <span class="pk-word">FRIA</span>
      <span class="pk-word">AI Act</span>
      <span class="pk-word">ISO 42001</span>
      <span class="pk-word">NIST AI RMF</span>
      <span class="pk-word is-poke">Assurance mesh</span>
      <span class="pk-word">AI TRiSM</span>
      <span class="pk-word">Responsible AI</span>
      <span class="pk-word">XAI</span>
      <span class="pk-word">SHAP</span>
      <span class="pk-word is-poke">Prompt ledger</span>
      <span class="pk-word">Bias audit</span>
      <span class="pk-word">Hallucination</span>
      <span class="pk-word">Grounding</span>
      <span class="pk-word">RAG</span>
      <span class="pk-word">Prompt injection</span>
      <span class="pk-word">Jailbreak</span>
      <span class="pk-word">Model registry</span>
      <span class="pk-word">Data lineage</span>
      <span class="pk-word">Audit trail</span>
      <span class="pk-word">Kill switch</span>
      <span class="pk-word is-poke">Bias firewall</span>
      <span class="pk-word">Rollback</span>
      <span class="pk-word">A/B test</span>
      <span class="pk-word">Canary release</span>
      <span class="pk-word">Shadow mode</span>
      <span class="pk-word">SLO</span>
      <span class="pk-word">AI Control Tower</span>
      <span class="pk-word">Compliance-as-code</span>
      <span class="pk-word">Policy-as-code</span>
      <span class="pk-word">AI literacy</span>
      <span class="pk-word">Sandbox</span>
      <span class="pk-word">Conformity assessment</span>
      <span class="pk-word is-poke">Ethical drift index</span>
      <span class="pk-word">Post-market monitoring</span>
      <span class="pk-word">Watermarking</span>
      <span class="pk-word">Model collapse</span>
      <span class="pk-word">Datasheets</span>
      <span class="pk-word">Data poisoning</span>
      <span class="pk-word">Constitutional AI</span>
      <span class="pk-word">Reward hacking</span>
      <span class="pk-word">Sycophancy</span>
      <span class="pk-word is-poke">Trust passport</span>
      <span class="pk-word">Model swap</span>
    </GovTerms>
    <div v-click class="hidden" />
  </div>
</div>

<!--
- Ask: seven of these words are made up. Which ones? Let the room shout
- [click] Compliance graph, Governance lakehouse, Assurance mesh, Prompt ledger, Bias firewall, Ethical drift index, Trust passport. The rest are real
- The vocabulary grows faster than anyone can follow
-->

---
title: The models
source: "FrontierSWE v2, Anthropic: Introducing Claude Fable 5.2 and Claude Mythos 5.2, 9 November 2026. Highest effort, Claude with safeguards. Figures from Anthropic."
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="field-wrap"><BenchBars /></div>
  </div>
</div>

<!--
- Models improve fast: Fable 5.1 to Fable 5.2 is 13.6 points in two months
- All five figures are from the same table and setup, but it is Anthropic's own table
- Differences of 1–3 points are noise
-->

---
title: Commits per day
source: "AlbGri/claude-code-commit-tracker, public GitHub only, to 20 Oct 2026 · February share: SemiAnalysis, Feb 2026"
---

<div class="frame-shell">
  <div class="frame-title" style="padding-top: 0">
    <h1 class="frame-title-text">Daily commits by Claude Code</h1>
    <div class="frame-subtitle">on public GitHub repositories, 2026. Analysts expect 20%+ by year end.</div>
  </div>
  <div class="frame-content is-centred">
    <div><CommitsChart /></div>
  </div>
</div>

<!--
- About 100k a day in January, about 1.6M a day now. One tool
- February: about 4 % of public GitHub commits (SemiAnalysis); 20 %+ projected by year end
- A floor: public repositories only
-->

---
title: Claude Code this autumn
source: "Claude Code changelog and What's new, code.claude.com. Claude blog, October 2026."
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="field-wrap"><CcTimeline /></div>
  </div>
</div>

<!--
- Five changes in six weeks: the tools move as fast as the models
- The axis draws first, then the events drop onto it in date order
-->

---
title: One person, a team
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="visual-split">
      <div class="statement">
        <div class="statement-text">One person can now run <em>a whole team</em> of agents.</div>
      </div>
      <div class="visual-side"><AgentLanes /></div>
    </div>
  </div>
</div>

<!--
- One person describes it; agents build in parallel
- Prototypes in an afternoon; non-coders shipping software
-->

---
title: Hermes Agent
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="repo-card">
      <img class="repo-logo" src="/hermes-agent-banner.png" alt="Hermes Agent" />
      <a class="repo-link" href="https://github.com/NousResearch/hermes-agent/pulls" target="_blank" rel="noopener">github.com/NousResearch/hermes-agent/pulls ↗</a>
    </div>
  </div>
</div>

<!--
- An open-source agent from Nous Research; the link opens live
- Tens of thousands of open pull requests, many written by agents
- Writing code got cheap. Reading it didn't
-->

---
title: /loop, /scheduled-agents and /goal
source: "code.claude.com/docs/en/scheduled-tasks, desktop-scheduled-tasks, routines and goal. Claude Code changelog 2.1.319."
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="field-wrap"><LoopVsGoal /></div>
  </div>
</div>

<!--
- /loop is a clock: the same prompt on an interval. For watching a PR, a pipeline, a deploy
- /scheduled-agents is the calendar: a new session at a time or on an event
- /goal is a goal: a small model checks after every turn whether the condition is met
- Rule of thumb: watch = /loop, finish = /goal, start by itself = scheduled
-->

---
title: The night shift
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="field-wrap"><DayNight /></div>
  </div>
</div>

<!--
- Plan by day, let the loop run at night, review in the morning
- The drawing loops: a twelve-second day and night
-->

---
title: 10× in a 1× ecosystem
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="solo" style="--z: 1"><TenX><span>10× code</span><span class="is-accent">1× ecosystem</span></TenX></div>
  </div>
</div>

<!--
- The agent writes ten times faster. Review, tests, CI and release do not
- That is where it piles up
-->

---
title: Now what?
---

<YouTubeClip class="bleed-img" id="pmIW2sBB-FU" :start="26" :active="$slidev.nav.currentPage === $page" />
<div class="video-cap">The AI solution is now live</div>

<!--
- The clip plays by itself (Finding Nemo, from 0:26) and needs the internet. Let it run to "Now what?", then move on
- That is where many teams are: the fish are out of the tank, but now what?
-->

---
title: A spreadsheet
---

<div class="frame-shell">
  <div class="frame-content is-centred">
    <GovSheet>
      <template #bar><span class="gs-file">ai-governance.xlsx</span><span class="gs-note">Fictional rows</span></template>
      <div class="gs-num">1</div><div class="gs-cell is-head">Date</div><div class="gs-cell is-head">Type</div><div class="gs-cell is-head">What happened?</div><div class="gs-cell is-head">Who takes it?</div><div class="gs-cell is-head">Status</div>
      <div class="gs-num">2</div><div class="gs-cell"><span class="gs-type">3 Nov</span></div><div class="gs-cell is-type"><span class="gs-type">Incident</span></div><div class="gs-cell"><span class="gs-type">CV agreement missing from minutes</span></div><div class="gs-cell"><span class="gs-type">Superuser</span></div><div class="gs-cell"><span class="gs-type">Prompt fixed</span></div>
      <div class="gs-num">3</div><div class="gs-cell"><span class="gs-type">5 Nov</span></div><div class="gs-cell is-type"><span class="gs-type">Incident</span></div><div class="gs-cell"><span class="gs-type">Wrong date in minutes</span></div><div class="gs-cell"><span class="gs-type">System owner</span></div><div class="gs-cell"><span class="gs-type">Sent to vendor</span></div>
      <div class="gs-num">4</div><div class="gs-cell"><span class="gs-type">10 Nov</span></div><div class="gs-cell is-type"><span class="gs-type">Evaluation</span></div><div class="gs-cell"><span class="gs-type">10 minutes checked against audio</span></div><div class="gs-cell"><span class="gs-type">Team lead</span></div><div class="gs-cell"><span class="gs-type">1 error found</span></div>
      <div class="gs-num">5</div><div class="gs-cell"><span class="gs-type">12 Nov</span></div><div class="gs-cell is-type"><span class="gs-type">Change</span></div><div class="gs-cell"><span class="gs-type">New model version from the vendor</span></div><div class="gs-cell"><span class="gs-type">System owner</span></div><div class="gs-cell"><span class="gs-type">Tested on 20 calls</span></div>
      <div class="gs-num">6</div><div class="gs-cell"><span class="gs-type">17 Nov</span></div><div class="gs-cell is-type"><span class="gs-type">Skills</span></div><div class="gs-cell"><span class="gs-type">Colleague unsure about the check</span></div><div class="gs-cell"><span class="gs-type">Superuser</span></div><div class="gs-cell"><span class="gs-type">Peer training</span></div>
    </GovSheet>
  </div>
</div>

<!--
- The rows type themselves while you talk
- A whole governance set-up can start as one spreadsheet: what happened, who takes it, what was done
- Build what you need now, and more when the need shows. Fictional rows
-->

---
title: The double standard
source: "Dietvorst, Simmons & Massey, Algorithm aversion, J. Exp. Psychology: General (2015). The scale is an illustration."
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="visual-split is-even">
      <div class="statement">
        <div class="statement-text">How do we <em>judge</em> AI?</div>
      </div>
      <div class="visual-side" style="max-height: none">
        <DoubleStandard />
      </div>
    </div>
  </div>
</div>

<!--
- The AI has to be perfect. The human just has to be there
- Each dot is a piece of work. The AI sits higher than the human, but is judged on the gap up to "Perfect"
- In one study people stopped using an algorithm as soon as they saw it err, though humans made 15–29 % more errors (Dietvorst et al. 2015)
-->

---
title: Accountability
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="visual-split">
      <div class="statement">
        <div class="statement-text"><em>Accountability</em>.</div>
      </div>
      <div class="visual-side" style="max-height: 31rem; justify-content: flex-end"><HandIn /></div>
    </div>
  </div>
</div>

<!--
- The AI can write the minutes. Your name is still on them
- Generating takes a second. Standing behind it takes time, and that is the time to make room for
-->

---
title: The scale
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="s4">
      <div class="s4-cap">Asymmetric knowledge</div>
      <div class="s4-body is-tall"><ScaleTip :step="$clicks" /></div>
    </div>
    <div v-click class="hidden" />
  </div>
</div>

<!--
- The relationship with vendors has always rested on asymmetric knowledge
- The scale tips towards the vendor by itself. [click] when you get to agents: they land on the customer's side, and the beam levels
-->

---
title: The cost of building
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="s4">
      <div class="s4-cap">Being able to build is <em style="font-style: normal; color: var(--accent)">not</em> the same as being able to run it</div>
      <div class="s4-body is-tall"><Iceberg /></div>
    </div>
  </div>
</div>

<!--
- Agentic development makes building cheap. Not running it. Plan for that from day one
- One enthusiast with an agent is just a new vendor who can quit
-->

---
title: Just-in-time software
source: "Thariq Shihipar, Using Claude Code: The unreasonable effectiveness of HTML, Claude blog, May 2026"
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="visual-split">
      <div class="statement">
        <div class="statement-text">Every document can become <em>software</em>.</div>
      </div>
      <div class="visual-side"><JitDoc /></div>
    </div>
  </div>
</div>

<!--
- Software made for one task, then thrown away: artifacts, HTML pages
- People read HTML far more than a spec or a PDF
- This deck is one
-->

---
title: Companies as APIs
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="visual-split">
      <div class="statement">
        <div class="statement-text">What if every company were just <em>an API</em>?</div>
      </div>
      <div class="visual-side"><ShopMerge /></div>
    </div>
  </div>
</div>

<!--
- If anyone can generate any frontend, why build your own?
- Companies publish an API and an agent spec; your agent builds your shop
-->

---
title: Your own webshop
---

<div class="frame-shell">
  <div class="frame-content is-centred">
    <WebshopJit :reveal="$clicks >= 1" />
    <div v-click class="hidden" />
  </div>
</div>

<!--
- Today: three shops, three layouts, ads, cookie bars, pop-ups
- [click] Your agent pulls all three into one shop, with your search and filters
-->

---
title: Five legs
source: Vo et al., "Vision language models are biased", ICLR 2026
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="visual-split">
      <div class="statement">
        <div class="statement-text">The best vision models notice the extra leg <em>1–2.5 %</em> of the time.</div>
      </div>
      <div class="visual-side"><FiveLegs /></div>
    </div>
  </div>
</div>

<!--
- Ask "how many legs?" The model says four
- It knows what dogs look like, so it doesn't look
-->

---
title: One scene
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="quiet">
      <div class="quiet-text">The next eighteen slides are <em>one scene</em></div>
      <div class="quiet-visual"><SceneTrack /></div>
    </div>
  </div>
</div>

<!--
- A product walkthrough: an AI platform where flows are built, reviewed and turned into apps
- One component in global-top.vue draws it; each slide sets `stage` in its frontmatter
-->

---
title: Tasks
stage: 2
clicks: 4
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- Every box is a task: read a document, ask a language model, look up the law, write a reply
- The example is a contract check; we follow it all the way
- [click] The same building blocks, another task: an enquiry answered from three sources
- [click] A straight flow: summarise, translate, make a Word file
- [click] Several inputs in, one combined table out
- [click] Back to the contract
-->

---
title: Documents
stage: 3
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- One box unfolds: Read document
- An uploaded file becomes text through OCR, with its tables and layout
- Flows use the text as a data source
-->

---
title: Back in the flow
stage: 3.5
clicks: 2
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- The box folds back
- [click] The boxes with the AI mark use a model: read the document, find the clauses, write the assessment. The law lookup is a plain lookup
- [click] But how do we know it works?
-->

---
title: Evaluations
stage: 4
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- Test cases: fixed examples that run again and again
- Press Run, and the whole flow runs on all of them
-->

---
title: Ready for review
stage: 5
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- Back in the flow: tested and ready
- Now the developer sends it for review
-->

---
title: Submission
stage: 5.5
clicks: 2
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- First, the solution is described
- [click] Then the developer answers the compliance questions: legal effect, personal data, transfers outside the EU, AI-generated content
- [click] The flow, its description and the assessment go to review together
-->

---
title: Review
stage: 6
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- Two tracks must approve: technical review and compliance review
- A person sits in both. AI does not approve itself
-->

---
title: Technical review
stage: 6.25
clicks: 1
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- A technical reviewer opens the flow and reads it through
- [click] Approved means the technical side is in order. Rejected, it goes back as a draft with feedback
-->

---
title: Technically approved
stage: 6.5
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- The first track is approved. Now compliance
-->

---
title: Compliance review
stage: 7
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- The compliance reviewer sees the answers, the description and the risk assessment
- The risk assessment is still missing, so the thread runs down to it
-->

---
title: Risk assessment
stage: 7.25
clicks: 1
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- Every published flow gets a risk assessment, tied to that version
- AI drafts it; it holds for 6, 12 or 24 months
- [click] A person is responsible: the compliance officer reviews the draft, writes the conclusion and approves
-->

---
title: Compliance approved
stage: 7.5
clicks: 1
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- Back with the compliance reviewer: the risk assessment is in place
- [click] Approved, for this version
-->

---
title: Both approved
stage: 8.5
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- Both people have signed off. The flow gets a fixed version, here 1.0, and becomes an app
-->

---
title: App
stage: 9
clicks: 1
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- The published flow becomes an app automatically
- [click] This is what the user sees: a form and an answer
-->

---
title: Sharing
stage: 10
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- Everything starts private; the owner decides who gets access
-->

---
title: API
stage: 11
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- An app is not tied to its own page: other systems call it through the API
- The answer streams back as server-sent events
-->

---
title: App factory
stage: 12
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- Zoom out: the contract check is one app among many. The animation runs quietly for a couple of minutes while you talk
- Every approved flow can become an app: the platform is an app factory
-->

---
title: Platform
stage: 13
clicks: 1
---

<div class="frame-shell"><div class="frame-content"></div></div>

<!--
- Zoom out: what we have seen is one platform
- [click] It folds into one mark
-->

---
title: Poll
---

<div class="frame-shell">
  <div class="frame-content">
    <AudiencePoll audience-id="pz7dk2">
      <h2>Which slide would you steal first?</h2>
      <ul>
        <li>The one-scene walkthrough</li>
        <li>The spreadsheet that types itself</li>
        <li>The five-legged dog</li>
      </ul>
    </AudiencePoll>
  </div>
</div>

<!--
Phones join with the code beside the poll. Go live once the room has joined.
-->

---
title: Thanks
---

<div class="deck-end">
  <div class="end-mark"><PrezziMark /></div>
  <p class="end-thanks" data-visual-offset="" data-visual-width="512.6" style="width: 551.39px; translate: -10.04px 0px">Now go create something cool</p>
  <div class="end-links" data-visual-offset="" style="translate: -0.01px 36.56px">
    <a class="end-link" href="https://github.com/syv-ai/prezzi" target="_blank" rel="noopener">github.com/syv-ai/prezzi</a>
    <a class="end-link" href="https://syv-ai.github.io/prezzi/" target="_blank" rel="noopener">syv-ai.github.io/prezzi</a>
  </div>
  <p class="end-cmd" data-visual-offset="" style="translate: 4.86px 45.14px; width: 727.7px" data-visual-width="718">git clone https://github.com/syv-ai/prezzi &amp;&amp; cd prezzi &amp;&amp; make install &amp;&amp; pnpm demo</p>
</div>

<!--
- The code is on GitHub, under the MIT license; this deck is presentations/29-11-2026-prezzi-demo
- The links open in a new tab
-->
