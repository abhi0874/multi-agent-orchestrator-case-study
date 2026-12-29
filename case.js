"use strict";
const screens = [
  ["01-review", "New Run showing the supervised local checklist and its limits",
    "Review the source notes, model and limits before confirming the run in Terminal."],
  ["02-result", "Agent Workspace with the checked Markdown, token totals and approval controls",
    "Check the two assignments and the file digest. Approval releases this version for download."],
  ["05-reopened", "Agent Workspace showing the approved checklist reopened from history",
    "After restarting the app, open Run History and download the approved file again. No new generation was needed."]
];
const shot = document.querySelector(".shot");
const buttons = document.querySelectorAll(".tabs button");
buttons.forEach((button, index) => {
  button.addEventListener("click", () => {
    buttons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    const [file, alt, caption] = screens[index];
    shot.href = shot.firstElementChild.src = "assets/" + file + ".png";
    shot.firstElementChild.alt = alt;
    document.getElementById("caption").textContent = caption;
  });
});

// Exact UTF-8 copies keep downloads available when opened directly from disk.
const original = "# OPS-28\n- Arun will test the screens on Monday\n- Lina will pack the cables on Wednesday";
const reopened = "# OPS-28\n- Arun will test the screens on Monday\n- Lina will pack the cables on Wednesday";
const approved = "f628812152930d0849669a665b43752a7c3ed3aa8b22d68632aab9cedba6ec1d";
if (location.protocol === "file:") {
  const files = {
    "setup.md": original,
    "reopened.md": reopened,
    "maintenance.md": "# OPS-17\n- Mira will inspect the pump on Tuesday\n- Dev will replace the filter on Friday",
    "run.json": String.raw`{
  "model": "mistral-small3.2:24b",
  "ollama": "0.40.24",
  "OPS-17": {
    "writer": {
      "document": "# OPS-17\n- Mira will inspect the pump on Tuesday\n- Dev will replace the filter on Friday"
    },
    "tokens": {
      "inputs": 628,
      "outputs": 32,
      "cumulative": 660
    }
  },
  "LAB-42": {
    "rejected": {
      "assignment": "Noor, draft a note for LAB-42: Monday crate labeling, Thursday sensor counting. Include a two-action Markdown checklist: [ ] Label crates, [ ] Count sensors. Due Friday."
    }
  },
  "OPS-28": {
    "source": {
      "a": "On Wednesday Lina will pack the cables.",
      "b": "On Monday Arun will test the screens."
    },
    "supervisor": {
      "order": "b,a"
    },
    "writer_input": [
      "On Monday Arun will test the screens.",
      "On Wednesday Lina will pack the cables."
    ],
    "writer": {
      "document": "# OPS-28\n- Arun will test the screens on Monday\n- Lina will pack the cables on Wednesday"
    },
    "tokens": {
      "supervisor": {
        "inputs": 595,
        "outputs": 7,
        "cumulative": 602
      },
      "writer": {
        "inputs": 620,
        "outputs": 34,
        "cumulative": 1256
      }
    },
    "requests": [
      "metadata",
      "metadata",
      "metadata",
      "metadata",
      "load",
      "metadata",
      "metadata",
      "render",
      "metadata",
      "metadata",
      "generation",
      "metadata",
      "metadata",
      "render",
      "metadata",
      "metadata",
      "generation",
      "metadata"
    ],
    "decision": "approved",
    "sha256": "f628812152930d0849669a665b43752a7c3ed3aa8b22d68632aab9cedba6ec1d",
    "restart": {
      "requests": [
        "pair",
        "history",
        "inspect"
      ],
      "sha256": "f628812152930d0849669a665b43752a7c3ed3aa8b22d68632aab9cedba6ec1d"
    }
  }
}
`
  };
  for (const link of document.querySelectorAll("a[download]")) {
    const type = link.download.endsWith(".json") ? "application/json" : "text/markdown";
    link.href = URL.createObjectURL(new Blob([files[link.download]], {type}));
  }
}
const change = document.getElementById("change");
const statusLine = document.getElementById("status");
document.getElementById("document").textContent = original;
let changed = false;
async function compare() {
  change.disabled = true;
  const data = new TextEncoder().encode(changed ? reopened + " " : reopened);
  document.getElementById("sample").textContent = changed ? "Edited copy" : "Reopened copy";
  try {
    const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
    const hash = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
    const matches = hash === approved && reopened === original && !changed;
    document.getElementById("digest").textContent = hash;
    statusLine.textContent = (matches ? "Exact match" : "Mismatch") + " · " + data.length + " bytes";
    statusLine.classList.toggle("changed", !matches);
    change.textContent = changed ? "Restore copy" : "Add one space";
    change.disabled = false;
  } catch {
    statusLine.textContent = "Browser hashing unavailable. Download both files to compare them locally.";
    change.hidden = true;
  }
}
change.addEventListener("click", () => { changed = !changed; compare(); });
compare();
