# Multi-Agent Orchestrator

A local AI supervisor dropped a person’s name and invented a deadline. I redesigned the handoff so the supervisor could choose the order of the notes while the application kept control of the facts.

![Source notes A and B cross into Monday-first order. The supervisor returns only the IDs b,a.](assets/cover.png)

**Explore offline** · Download and extract this repository, then open [index.html](index.html) in a browser. The page includes a walkthrough and an interactive file comparison. This repository contains the case study, selected evidence and verification code. It runs without a model, API key, web server or build step.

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

The verifier reconstructs the writer’s input from the supervisor’s selection, checks the recorded token and request counts, and compares the writer’s output with both downloads. It also checks [maintenance.md](evidence/maintenance.md) from OPS-17, an earlier direct writer test.

The expected SHA-256 of `setup.md` is `f628812152930d0849669a665b43752a7c3ed3aa8b22d68632aab9cedba6ec1d`. Both Markdown downloads end with the final word, without a trailing line break.

The [export](evidence/run.json) contains selected fields from the original run records. The verifier checks consistency within this snapshot. It cannot independently prove execution or repeat the private 50-file audit. The interactive comparison uses embedded copies of the two downloads.

## Tradeoffs and scope

A deterministic sort would be simpler for weekdays. I chose this task because a reviewer can check every fact. Restricting the supervisor’s response removes its ability to rewrite the handoff. The writer can still make mistakes, so it has a separate output check. The failed and successful examples have different inputs and provide no controlled comparison of model quality.

Live verification covered two fixed synthetic checklists on a Mac using Mistral Small 3.2 24B through Ollama 0.40.24. The supervised checklist went through the integrated UI. The direct checklist used an earlier isolated runner. Other scripted workflows are simulations. Open-ended live tasks, cloud BYOK, hybrid routing and production deployment remain outside this developer build’s acceptance.

**Abhishesh Ramadas Shet** · December 2026
