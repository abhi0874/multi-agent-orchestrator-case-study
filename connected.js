"use strict";
(() => {
  const params = new URLSearchParams(location.search);
  history.replaceState(null, "", location.pathname);
  const notice = document.getElementById("notice");
  const state = params.get("state"),
    code = params.get("code");
  if (
    !state ||
    !/^[A-Za-z0-9_-]{43}$/.test(state) ||
    !code ||
    params.getAll("state").length !== 1 ||
    params.getAll("code").length !== 1 ||
    !globalThis.BroadcastChannel
  ) {
    notice.textContent =
      "Authorization was cancelled or incomplete. Reconnect in the original tab.";
    return;
  }
  const channel = new BroadcastChannel("mao-connect-" + state);
  const timer = setTimeout(() => {
    channel.close();
    notice.textContent =
      "Could not find the original tab. Open the workspace and start a new connection.";
  }, 8000);
  channel.onmessage = ({ data }) => {
    if (data?.received !== true) return;
    clearTimeout(timer);
    channel.close();
    notice.textContent =
      "Authorization received. The original tab will confirm the connection. No task has been sent.";
  };
  channel.postMessage({ state, code });
})();
