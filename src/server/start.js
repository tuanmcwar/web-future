import { dir, basisApp, checkAlerts } from "./runtime.js";
import { server } from "./http.js";

const host =
  process.env.HOST ||
  (process.env.RAILWAY_PROJECT_ID ? "0.0.0.0" : "127.0.0.1");
server.listen(Number(process.env.PORT || 3000), host, () =>
  console.log(
    "Future http://" + host + ":" + server.address().port,
    " SQLite:",
    dir,
  ),
);
server.once("listening", () => {
  const scanBasis = () =>
    basisApp.tick().catch((e) => console.warn("Basis", e.message));
  scanBasis();
  setInterval(scanBasis, 1000);
  checkAlerts();
  setInterval(checkAlerts, 1000);
});
