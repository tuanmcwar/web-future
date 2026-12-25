function device(ua = "") {
  const browser = /Edg/.test(ua)
    ? "Edge"
    : /Firefox|FxiOS/.test(ua)
      ? "Firefox"
      : /Chrome|CriOS/.test(ua)
        ? "Chrome"
        : /Safari/.test(ua)
          ? "Safari"
          : "Trình duyệt";
  const os =
    ua.match(/Windows|Android|iPhone|iPad|Macintosh|Linux/)?.[0] || "Khác";
  return browser + " · " + os;
}
export function access(req) {
  const host = req.headers.host || "";
  const local =
    ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
      req.socket.remoteAddress,
    ) &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) &&
    !Object.keys(req.headers).some(
      (k) =>
        k === "forwarded" ||
        k.startsWith("x-forwarded-") ||
        k === "x-real-ip" ||
        k === "cf-connecting-ip",
    ) &&
    !process.env.PUBLIC_ORIGIN;
  const origin = local ? "http://" + host : "https://" + host;
  const remote =
    process.env.PUBLIC_ORIGIN === origin &&
    (req.socket.encrypted || req.headers["x-forwarded-proto"] === "https");
  if (
    (!local && !remote) ||
    (req.headers.origin && req.headers.origin !== origin) ||
    ["cross-site", "same-site"].includes(req.headers["sec-fetch-site"])
  )
    return null;
  return {
    local,
    name: local ? "future_" + (req.socket.localPort || 3000) : "__Host-future",
  };
}

export { device };
