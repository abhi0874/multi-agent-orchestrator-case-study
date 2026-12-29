"use strict";
window.cloudUI = (() => {
  const method = get("method"),
    model = get("model"),
    dialog = get("review"),
    login = get("login");
  const hosted =
    location.protocol === "https:" &&
    window.isSecureContext &&
    !!window.Worker &&
    !!window.BroadcastChannel &&
    window.top === window.self;
  const isCloud = () => engine.value === "cloud";
  const isWeb = () => isCloud() && method.value === "signin";
  let paused = false;
  let worker = null,
    connected = false,
    approval = null,
    pending = null,
    waiting = null,
    link = null;
  const text = (id, value) => {
    get(id).textContent = value;
    get(id).hidden = !value;
  };
  function trouble(msg) {
    text("problem", msg);
  }
  function close(reason) {
    paused = true;
    worker?.terminate();
    worker = null;
    connected = false;
    login.hidden = true;
    login.removeAttribute("href");
    get("disconnect").hidden = true;
    get("reconnect").hidden = false;
    get("connectionState").textContent = reason;
    waiting?.reject(new WorkflowError(reason));
    waiting = null;
    if (isWeb() && dialog.open) {
      approval = null;
      dialog.close();
    }
    if (isWeb()) get("run").disabled = true;
  }
  function start() {
    if (!isWeb() || !hosted || worker) return;
    paused = false;
    get("reconnect").hidden = true;
    get("connectionState").textContent = "Preparing sign-in…";
    try {
      const channel = new Worker("auth-worker.js");
      worker = channel;
      channel.onerror = () => {
        if (worker === channel)
          close("Could not start the connection. Use the local key option.");
      };
      channel.onmessage = ({ data }) => {
        if (channel !== worker) return;
        switch (data.type) {
          case "login": {
            const url = new URL(data.url);
            if (
              url.origin !== "https://openrouter.ai" ||
              url.pathname !== "/auth"
            ) {
              close("Invalid sign-in destination.");
              break;
            }
            login.href = url.href;
            login.hidden = false;
            get("connectionState").textContent =
              "Sign in on OpenRouter, then return here to review your request.";
            break;
          }
          case "checking":
            login.hidden = true;
            get("connectionState").textContent =
              "Checking the key limit and expiry…";
            break;
          case "connected":
            login.hidden = true;
            login.removeAttribute("href");
            get("disconnect").hidden = false;
            get("disconnect").textContent = "Disconnect";
            connected = true;
            get("connectionState").textContent =
              "Connected · Up to 10 minutes. No automatic sends.";
            get("run").disabled = false;
            break;
          case "progress": {
            if (!waiting) break;
            const { usage, phase } = data.step;
            if (phase) get("phase").textContent = phase;
            if (usage) {
              waiting.receipts.push(
                usage.role +
                  " · " +
                  usage.input +
                  " in / " +
                  usage.output +
                  " out · $0",
              );
              text("cloudStatus", waiting.receipts.join(" · "));
            }
            break;
          }
          case "done":
            waiting?.resolve(data.value);
            waiting = null;
            break;
          case "closed":
            close(data.reason);
            break;
        }
      };
    } catch {
      close("Browser sign-in is unavailable. Select Existing key in Terminal.");
    }
  }
  function sync() {
    if (!isWeb() && worker) close("Disconnected.");
    if (!isWeb()) paused = false;
    get("cloud").hidden = !isCloud();
    get("signinPanel").hidden = !isWeb();
    get("localPanel").hidden = isWeb();
    get("runLabel").textContent = isCloud()
      ? isWeb()
        ? "Review AI run"
        : "Review request"
      : "Run workflow";
    if (isCloud()) {
      get("engineHint").textContent =
        "Free routes only. No automatic retries. Never put a key in your notes.";
      get("run").disabled = !!active || (isWeb() && !connected);
      if (isWeb() && !worker && !paused) start();
    }
  }
  function clear() {
    if (dialog.open) dialog.close();
    approval = null;
    pending = null;
    get("importResult").value = "";
    get("importWrap").hidden = true;
    get("payloads").replaceChildren();
    if (link) URL.revokeObjectURL(link);
    link = null;
    text("cloudStatus", "");
    queueMicrotask(sync);
  }
  function prepareInput(p, id) {
    return {
      id,
      profile: model.value,
      name: p.name,
      team: p.team,
      tasks: p.rows.map((r) => r.line),
    };
  }
  function unchanged(item) {
    const now = plan();
    return (
      isCloud() &&
      !now.error &&
      method.value === item.method &&
      JSON.stringify(prepareInput(now, item.input.id)) ===
        JSON.stringify(item.input)
    );
  }
  function review(p) {
    if (isWeb() && !connected) {
      trouble("Connect OpenRouter before reviewing a run.");
      return;
    }
    try {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
        v.toString(16).padStart(2, "0"),
      ).join("");
      const input = prepareInput(p, id),
        job = CloudRoute.plan(input);
      const n = job.calls.length;
      const panel = get("payloads");
      panel.replaceChildren();
      get("recipient").textContent =
        "OpenRouter → " +
        job.profile.provider +
        " · " +
        job.profile.name +
        " · " +
        (p.team ? "Both roles" : "Writer only");
      get("limits").textContent =
        "Up to " +
        n +
        " model " +
        (n === 1 ? "call" : "calls") +
        " · " +
        (p.team ? "5,120" : "4,096") +
        " output tokens total · 90 seconds · $0 route cap. The app checks your key and endpoint before each call.";
      for (const call of job.calls) {
        const box = document.createElement("details"),
          title = document.createElement("summary"),
          raw = document.createElement("pre");
        title.textContent = call.role + " · View exact request";
        raw.textContent = JSON.stringify(call.body, null, 2);
        box.append(title, raw);
        panel.append(box);
      }
      const preview = document.createElement("pre");
      preview.className = "payload";
      preview.textContent =
        p.name + "\n" + p.sorted.map((r) => r.id + " · " + r.line).join("\n");
      panel.prepend(preview);
      get("send").textContent = isWeb()
        ? "Send " + n + " " + (n === 1 ? "prompt" : "prompts")
        : "Download request";
      get("reviewTitle").textContent = isWeb()
        ? "Review your AI run"
        : "Export for Terminal";
      approval = { input, job, method: method.value, p };
      dialog.showModal();
    } catch (e) {
      trouble(CloudRoute.message(e));
    }
  }
  function validated(item, result, source) {
    if (!unchanged(item))
      throw new WorkflowError("Your inputs changed. Review a fresh request.");
    try {
      const receipts = CloudRoute.validate(item.job, result);
      return { receipts, output: result.output, order: result.order, source };
    } catch (e) {
      throw new WorkflowError(CloudRoute.message(e));
    }
  }
  function runHere(item, signal) {
    if (!connected || !worker || waiting)
      throw new WorkflowError("Reconnect to OpenRouter.");
    return new Promise((resolve, reject) => {
      waiting = { resolve, reject, receipts: [] };
      signal.addEventListener(
        "abort",
        () => {
          if (waiting?.resolve === resolve)
            close(
              "Cancelled. Check OpenRouter activity for requests already sent.",
            );
        },
        { once: true },
      );
      worker.postMessage({ type: "run", input: item.input });
    }).then((value) => validated(item, value, "Live AI · OpenRouter"));
  }
  function exportInput(item) {
    pending = item;
    link = URL.createObjectURL(
      new Blob([JSON.stringify(item.input)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = link;
    a.download = "mao-request.json";
    document.body.append(a);
    a.click();
    a.remove();
    get("importWrap").hidden = false;
    text(
      "cloudStatus",
      "Request exported. Keep this tab open and import the result after running the command.",
    );
  }
  get("send").onclick = () => {
    const item = approval;
    approval = null;
    dialog.close();
    if (!item || !unchanged(item)) {
      trouble("Inputs changed. Review a new request.");
      return;
    }
    if (isWeb()) runAndDisplay(item.p, (signal) => runHere(item, signal));
    else exportInput(item);
  };
  get("back").onclick = () => {
    approval = null;
    dialog.close();
  };
  dialog.oncancel = () => {
    approval = null;
  };
  get("importResult").onchange = async (event) => {
    const file = event.target.files[0],
      item = pending;
    event.target.value = "";
    if (!item || !file) return;
    try {
      if (file.size > 65536) throw new Error();
      const result = JSON.parse(await file.text());
      if (pending !== item) return;
      const output = validated(
        item,
        result,
        "Local runner · Imported usage is self-reported.",
      );
      pending = null;
      get("importWrap").hidden = true;
      text("cloudStatus", "Imported result. Check the draft before approval.");
      get("problem").hidden = true;
      await runAndDisplay(item.p, async () => output);
    } catch {
      if (pending === item)
        trouble(
          "Choose the result JSON for this exact request. No additional call was made.",
        );
    }
  };
  login.onclick = () => {
    get("connectionState").textContent =
      "Finish authorization in the OpenRouter tab. Return here to review the exact prompts.";
    get("disconnect").textContent = "Cancel connection";
    get("disconnect").hidden = false;
    setTimeout(() => {
      login.hidden = true;
    }, 0);
  };
  get("chooseAI").onclick = (event) => {
    event.preventDefault();
    if (!isCloud()) {
      engine.value = "cloud";
      invalidate();
    }
    engine.focus({ preventScroll: true });
    engine.scrollIntoView({ block: "center" });
  };
  get("disconnect").onclick = () => {
    close(
      "Disconnected. Revoke the key at OpenRouter to end access at the provider.",
    );
    invalidate();
    get("problem").hidden = true;
  };
  get("reconnect").onclick = () => {
    invalidate();
    start();
  };
  method.onchange = model.onchange = invalidate;
  if (!hosted) {
    method.options[0].disabled = true;
    method.options[0].defaultSelected = false;
    method.options[1].defaultSelected = true;
    method.value = "local";
  }
  window.addEventListener("pagehide", () => {
    close("Disconnected.");
    clear();
  });
  sync();
  return { invalidate: clear, review, sync };
})();
