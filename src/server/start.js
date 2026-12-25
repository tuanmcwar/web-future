import { store, dir, basisApp, checkAlerts } from "./runtime.js";
import { server } from "./http.js";

const host =
  process.env.HOST ||
  (process.env.RAILWAY_PROJECT_ID ? "0.0.0.0" : "127.0.0.1");
server.listen(Number(process.env.PORT || 3000), host, () =>
  console.log(
    "Future http://" + host + ":" + server.address().port,
    store.flush ? "Turso" : "SQLite:",
    store.flush ? "đã kết nối" : dir,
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

if (store.flush) {
  let syncing = false;
  const timer = setInterval(async () => {
    if (syncing) return;
    syncing = true;
    try {
      await store.flush();
    } catch {
      console.error("Chưa đồng bộ Turso, sẽ thử lại.");
    } finally {
      syncing = false;
    }
  }, 2000);
  async function stop() {
    clearInterval(timer);
    server.close();
    try {
      await store.flush();
      process.exit(0);
    } catch {
      console.error("Không lưu được các thay đổi cuối lên Turso.");
      process.exit(1);
    }
  }
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
}
