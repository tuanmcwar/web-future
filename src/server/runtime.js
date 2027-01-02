import { ratioQueue, attachPumpData } from "../modules/alerts/price-ratios.js";
import { createInbox } from "../modules/notifications/inbox.js";
import { makeBasisRatios } from "../modules/basis/basis-ratios.js";
import { basis } from "../modules/basis/basis.js";
import { notifications } from "../modules/notifications/notifications.js";
import { depthAlerts, followPrice } from "../modules/alerts/depth-alerts.js";
import { priceAlerts } from "../modules/alerts/price-alerts.js";
import { scanner } from "../modules/search/scan.js";
import { DepthAverage, saveDepth } from "../modules/orderbook/average.js";
import { dataDir } from "../database/owner.js";
import { openDatabase } from "../database/turso.js";
import { identity } from "../modules/account/identity.js";
import { marketPool } from "./market-pool.js";

const dir = dataDir();
const store = await openDatabase();
const auth = identity(store);

const { watch, stream, get } = marketPool();
const search = scanner(store.db);
const basisRatios = makeBasisRatios();
const basisApp = basis(store, {
  stream,
  get,
  notify(result, s) {
    emit({ alerts: true });
    if (result === "added" && active.has(s)) {
      active.get(s).stop();
      active.delete(s);
    }
    sync();
  },
});
const depth = depthAlerts(store),
  ob = depthAlerts(store, true);
ob.clean(Date.now());
depth.clean(Date.now());
setInterval(() => {
  depth.clean(Date.now());
  ob.clean(Date.now());
}, 60000);
let alertNotice;
const alerts = priceAlerts(store.db, {
  stream,
  get,
  follow: (s, f, t) => followPrice(store, s, f, t),
  notify(tracking, s, t, frame) {
    pumpQueue.add({ s, t, frame }, true);
    if (tracking) {
      if (tracking === "added" && active.has(s)) {
        active.get(s).stop();
        active.delete(s);
      }
      sync();
    }
    alertNotice ??= setTimeout(() => {
      alertNotice = null;
      emit({ alerts: true });
    }, 120);
  },
});
const bookCards = () => attachPumpData(store.db, store.cards());
const pumpQueue = ratioQueue(store.db, (pump) => emit({ pump }));
for (const coin of bookCards())
  for (const row of Object.values(coin.pumps || {})) pumpQueue.add(row);
for (const row of store.db
  .prepare("SELECT s,t,frame,body FROM price_hits WHERE t>? ORDER BY t DESC")
  .all(Date.now() - 600000))
  pumpQueue.add({ ...row, ratios: JSON.parse(row.body).ratios }, true);
function priceView(page) {
  const view = alerts.view(page);
  for (const row of view.rows) pumpQueue.add(row);
  return view;
}
function checkAlerts() {
  pumpQueue.tick().catch((e) => console.warn("Long/Short", e.message));
  alerts.tick().catch((e) => console.warn("Cảnh báo", e.message));
}
const clients = new Set(),
  active = new Map();
const emit = (msg, to = clients) => {
  const line = "data: " + JSON.stringify(msg) + "\n\n";
  for (let c of to)
    if (c.writableLength > 1000000) c.destroy();
    else c.write(line);
};
function save(a, t) {
  if (active.get(a.s) !== a) return;
  if (saveDepth(a, t, store)) {
    const hit = depth.evaluate(a.s, t),
      basisHit = ob.evaluate(a.s, t);
    if (basisHit) emit({ coins: bookCards() });
    emit({ history: a.s, latest: store.latest(a.s), alerts: hit || basisHit });
  }
}
const notices = notifications(store.db, emit);
const inbox = createInbox(store.db, emit);
inbox.clean();
setInterval(inbox.clean, 60000);
setInterval(
  () => notices.tick().catch(() => console.warn("Lỗi xử lý thông báo")),
  500,
);
function depthView(page, basisOnly = false) {
  const data = (basisOnly ? ob : depth).view(page);
  const coins = [...active.values()].filter(
    (a) => !basisOnly || a.tags?.includes("BASIS"),
  );
  return {
    ...data,
    market: {
      total: coins.length,
      ready: coins.filter((a) => a.data && Date.now() - a.received < 5000)
        .length,
      previous: data.previous,
    },
  };
}
function sync() {
  const coins = bookCards();
  for (let [s, a] of active)
    if (!coins.some((c) => c.s === s)) {
      a.stop();
      active.delete(s);
    }
  for (let c of coins) {
    if (active.has(c.s)) {
      Object.assign(active.get(c.s), c);
      continue;
    }
    const a = { ...c, accumulator: new DepthAverage(), status: "Đang kết nối" };
    active.set(c.s, a);
    emit({ s: c.s, status: a.status, data: null });
    a.stop = watch(c.s, (data, status) => {
      if (active.get(c.s) !== a) return;
      Object.assign(a, { data, status, received: Date.now() });
      save(a, a.received);
      emit({ s: c.s, data, status });
    });
  }
  emit({ coins, now: Date.now() });
}
store.expire(Date.now());
await store.flush?.();
sync();
setInterval(() => {
  const t = Date.now();
  if ([...active.values()].some((a) => a.expires <= t) && store.expire(t))
    sync();
  for (let a of active.values()) save(a, t);
}, 250);
setInterval(() => emit({ now: Date.now() }), 10000);
function checkStreams() {
  for (const res of clients) {
    if (!res.valid()) {
      clients.delete(res);
      res.end("event: expired\ndata: {}\n\n");
    }
  }
}
setInterval(checkStreams, 1000);
auth.clean();
setInterval(auth.clean, 60000);

export {
  store,
  auth,
  search,
  basisRatios,
  basisApp,
  depth,
  ob,
  alerts,
  checkAlerts,
  priceView,
  pumpQueue,
  bookCards,
  clients,
  active,
  emit,
  notices,
  inbox,
  depthView,
  sync,
  checkStreams,
  dir,
};
