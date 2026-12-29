# Multi-Agent Orchestrator

**[Run the interactive workspace](https://abhi0874.github.io/multi-agent-orchestrator-case-study/)** · [Read the engineering case study](https://abhi0874.github.io/multi-agent-orchestrator-case-study/case-study.html)

What happens when an AI supervisor rewrites a task and drops the owner? I built a workflow that limits the supervisor to ordering task IDs. The application gives the writer the original notes and checks every line before download.

## Live results

I ran the same two synthetic tasks in Safari using **Liquid LFM3 1.7B through OpenRouter** on 29 December 2026. The input listed Wednesday before Monday. Both workflows produced a valid Markdown checklist without edits.

| Workflow and output | First task | Model calls | Input tokens | Output tokens | Total tokens | Reported cost |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Writer only](evidence/liquid-writer.md) | Wednesday · Lina packs cables | 1 | 119 | 424 | 543 | $0.00 |
| [Supervisor + writer](evidence/liquid-supervised.md) | Monday · Arun tests screens | 2 | 194 | 849 | 1,043 | $0.00 |

The supervisor chose **B → A**. It used 75 input and 323 output tokens. The writer used 119 input and 526 output tokens. The extra call changed only the order of the two lines. Each 98-byte download matched its own approval digest. [Verify both files offline](#verify-the-exported-evidence).

I checked the three calls against OpenRouter’s generation logs. The two runs used **1,586 tokens** in total. These results describe one example per workflow on the [tested build](https://github.com/abhi0874/multi-agent-orchestrator-case-study/commit/d1025c86552cbde540c43c16d78222b95170a9b1). They do not establish general accuracy or future availability.

## Try the workspace

Enter a project name and up to 12 tasks, one per line. Choose **Supervisor + writer** for weekday order or **Writer only** for input order. Select **Run workflow** to produce a Markdown checklist. Try changing an owner in the draft. The download stays blocked until the exact task text is restored. **Inspect run** shows the handoff and file digest.

The default engine runs deterministic rules in your browser. It sorts by the first English weekday in each task, with Monday first, stable ties and undated tasks last. It trims surrounding whitespace, ignores blank lines and escapes Markdown punctuation. Browser rules make no API requests with your notes. To run offline, extract the repository and open [index.html](index.html).

**Optional on-device AI** appears as an available choice only if the browser reports an installed model ready through the [Prompt API](https://developer.chrome.com/docs/ai/prompt-api). The app checks the returned ID order before starting the writer and compares the draft with the required checklist. If the model changes a fact, review the blocked line or rerun using browser rules. The app has no cloud fallback.

## Live AI with your own OpenRouter account

Select **Live AI · Bring your own key** under Engine. Choose **LFM3 1.7B · Liquid** to try the verified route. Gemma 4 31B through Google AI Studio is also listed. Use synthetic examples only. OpenRouter and the selected provider may retain or train on submitted data. Review [OpenRouter data handling](https://openrouter.ai/docs/guides/privacy/data-collection) before connecting.

- **Sign in with OpenRouter** opens [OpenRouter authorization](https://openrouter.ai/docs/guides/overview/auth/oauth) in a separate tab. Keep the $0.01 key limit and one-hour expiration. Return to the original tab to review the requests. A temporary worker holds the key in memory for up to ten minutes. Leaving the page or disconnecting clears that session. To invalidate the key at the provider, [revoke it on OpenRouter](https://openrouter.ai/settings/keys). The site has no key input or application backend.
- **Existing key in Terminal** lets the visitor keep an existing OpenRouter key outside the browser. Download the reviewed request and the [runner](openrouter.js) into the same directory. Save the runner as `mao-run.cjs`. Review the code and run `node mao-run.cjs mao-request.json` with Node.js 22 or newer. Check the printed request bodies, type `SEND`, then supply the key at the hidden prompt. Import the resulting `mao-result-*.json` in the original tab. Treat both files as private. The page checks the request ID, role sequence, usage, handoff and output. Imported receipts are self-reported.

Each invocation uses a 90-second deadline, one model and one [fixed provider route](https://openrouter.ai/docs/guides/routing/provider-selection). Only free endpoints are requested. The app checks the key and the route before each inference and sets maximum input, output and per-request prices to zero. The key limit is separate from the routing policy. No automatic retry or paid fallback is configured. Cancellation cannot recall data already sent.

For a supervised run the first prompt contains only IDs and weekdays. The writer receives the project heading and tasks only if the model returns the exact approved order. Writer-only mode sends just the writer prompt. The writer produces a Markdown file, checked against the source lines after normalizing line endings and one optional final newline. Review the draft before downloading. If delivery is uncertain, check [OpenRouter activity](https://openrouter.ai/activity) before starting another run.

**Other routes.** The Gemma test stopped at an HTTP 429 rate limit and produced no file. The Terminal runner has been tested with simulated responses only. The app stops if a pinned route changes or the selected provider declines the request.

## Recorded local run

The [case study](case-study.html) documents a separate local Ollama run. The recorded model, token counts and restart checks below belong to that run. The browser workspace has its own inputs and performs no calls to the local application.

![Source notes A and B cross into Monday-first order. The supervisor returns only the IDs b,a.](assets/cover.png)

[Review the plan](assets/01-review.png) · [See the reopened file](assets/05-reopened.png) · [Inspect the run record](evidence/run.json) · [Read the verifier](verify.py)

## The failure that changed the design

The first supervised task, LAB-42, assigned Monday’s crate labeling to Noor and Thursday’s sensor count to Leo. The supervisor wrote a new assignment, left out Leo and added “Due Friday.” The missing name triggered a check that stopped the run before the writer saw the brief.

For a new task, OPS-28, I gave the supervisor a smaller decision. It could return a permutation of two source IDs. The host validated the selection, expanded the IDs into the original lines and passed those lines to a writer using the same local model.

| Stage | Recorded result |
| --- | --- |
| Input A | On Wednesday Lina will pack the cables. |
| Input B | On Monday Arun will test the screens. |
| Supervisor | `{"order":"b,a"}` |
| Host | Passed B and A to the writer verbatim |
| Writer | Produced [setup.md](evidence/setup.md) with both owners, actions and days |
| Operator | Approved the checked version for download |
| After restart | Downloaded [the same 88 bytes](evidence/reopened.md) from history without another generation |

![Agent Workspace displays both checklist items, the SHA-256 digest and the choice to approve or reject the document.](assets/02-result.png)

## What the run measured

The Python service handled the local model connection, validation, approval and file history. The TypeScript interface exposed the plan and the resulting document. The operator confirmed execution in Terminal and separately approved the file in the browser.

| OPS-28 role | Input tokens | Output tokens | Total |
| --- | ---: | ---: | ---: |
| Supervisor | 595 | 7 | 602 |
| Writer | 620 | 34 | 654 |
| **Total** | **1,215** | **41** | **1,256** |

The 18 local requests included two generations, one model load, two prompt renders and 13 metadata operations. Provider fees were $0. The full local inventory check found all 50 run files unchanged after the app restarted.

## Verify the exported evidence

Run this command from the extracted folder with Python 3.9 or later.

```sh
python3 -I -B verify.py
```

For the Liquid runs, the verifier checks each file against the original notes, expected order and approved SHA-256 digest. The provider usage figures above come from manual observations. The script makes no network calls.

For the local Ollama runs, it reconstructs the writer’s input from the supervisor’s selection, checks the recorded token and request counts, and compares the writer’s output with both downloads. It also checks [maintenance.md](evidence/maintenance.md) from OPS-17, an earlier direct writer test.

The expected SHA-256 of `setup.md` is `f628812152930d0849669a665b43752a7c3ed3aa8b22d68632aab9cedba6ec1d`. Both Markdown downloads end with the final word, without a trailing line break.

The [export](evidence/run.json) contains selected fields from the original run records. The verifier checks consistency within this snapshot. It cannot independently prove execution or repeat the private 50-file audit. The interactive comparison uses embedded copies of the two downloads.

## Tradeoffs and scope

A deterministic sort would be simpler for weekdays. I chose this task because a reviewer can check every fact. Restricting the supervisor’s response removes its ability to rewrite the handoff. The writer can still make mistakes, so it has a separate output check. The failed and successful examples have different inputs and provide no controlled comparison of model quality.

Local verification covered two fixed synthetic checklists on a Mac using Mistral Small 3.2 24B through Ollama 0.40.24. The supervised checklist went through the integrated UI. The direct checklist used an earlier isolated runner. Other scripted workflows are simulations. Open-ended live tasks, cloud BYOK, hybrid routing and production deployment remain outside the local developer build’s acceptance. The live OpenRouter results apply to the separate web workspace.

**Abhishesh Ramadas Shet** · December 2026
