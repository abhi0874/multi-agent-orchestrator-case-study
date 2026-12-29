"use strict";
importScripts("openrouter.js");
const send = (data) => self.postMessage(data);
const random = () => crypto.getRandomValues(new Uint8Array(32));
const encode = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
let channel,
  session = "",
  busy = false,
  expires = 0;
function stop(reason) {
  session = "";
  channel?.close();
  send({ type: "closed", reason });
  self.close();
}
async function prepare() {
  const verifier = encode(random()),
    state = encode(random());
  const challenge = encode(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
    ),
  );
  const url = new URL("https://openrouter.ai/auth");
  url.search = new URLSearchParams({
    callback_url: new URL("connected.html", self.location.href).href,
    code_challenge: challenge,
    code_challenge_method: "S256",
    state,
    key_label: "MAO checklist demo",
    limit: "0.01",
    expiration: "1-hour",
  });
  const timer = setTimeout(
    () => stop("Connection window expired. Start again."),
    600000,
  );
  channel = new BroadcastChannel("mao-connect-" + state);
  let claimed = false;
  channel.onmessage = async ({ data }) => {
    if (
      claimed ||
      data?.state !== state ||
      typeof data.code !== "string" ||
      !/^[A-Za-z0-9._~-]{8,1024}$/.test(data.code)
    )
      return;
    claimed = true;
    channel.postMessage({ received: true });
    channel.close();
    clearTimeout(timer);
    send({ type: "checking" });
    try {
      const signal = AbortSignal.timeout(20000);
      const grant = await CloudRoute.request("auth/keys", signal, null, {
        code: data.code,
        code_verifier: verifier,
        code_challenge_method: "S256",
      });
      await CloudRoute.account(grant.key, signal, true);
      session = grant.key;
      expires = Date.now() + 600000;
      setTimeout(
        () => stop("Disconnected after 10 minutes. Reconnect to run again."),
        600000,
      );
      send({ type: "connected" });
    } catch (e) {
      stop(CloudRoute.message(e));
    }
  };
  send({ type: "login", url: url.href });
}
self.onmessage = async ({ data }) => {
  if (data?.type !== "run" || !session || busy) return;
  if (Date.now() >= expires) {
    stop("Connection expired. Reconnect to run again.");
    return;
  }
  busy = true;
  try {
    const value = await CloudRoute.execute(
      data.input,
      session,
      AbortSignal.timeout(90000),
      true,
      (step) => send({ type: "progress", step }),
    );
    send({ type: "done", value });
  } catch (e) {
    stop(CloudRoute.message(e));
  } finally {
    busy = false;
  }
};
prepare().catch(() =>
  stop("Browser sign-in is unavailable. Use the local key option."),
);
