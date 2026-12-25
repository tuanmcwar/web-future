import { subscribe } from "../exchanges/binance/kline-stream.js";
import { watch, request } from "../exchanges/binance/feed.js";

export function marketPool(
  openBook = watch,
  openKlines = subscribe,
  get = request,
) {
  const books = new Map(),
    streams = new Map(),
    reads = new Map();
  function listen(map, key, start, fn) {
    let channel = map.get(key);
    if (!channel) {
      channel = { listeners: new Set() };
      map.set(key, channel);
    }
    const handler = (...args) => fn(...args);
    channel.listeners.add(handler);
    if (!channel.source)
      channel.source = start((...args) => {
        channel.last = args;
        for (const listener of channel.listeners) listener(...args);
      });
    else if (map === books && channel.last) handler(...channel.last);
    return {
      connected: () => channel.source.connected?.() || 0,
      stop() {
        if (!channel.listeners.delete(handler) || channel.listeners.size)
          return;
        map.delete(key);
        channel.source.stop();
      },
    };
  }
  return {
    watch: (s, fn) =>
      listen(books, s, (cb) => ({ stop: openBook(s, cb) }), fn).stop,
    stream: (symbols, frame, fn) =>
      listen(
        streams,
        JSON.stringify([frame, symbols]),
        (cb) => openKlines(symbols, frame, cb),
        fn,
      ),
    get(path) {
      if (!reads.has(path))
        reads.set(
          path,
          Promise.resolve()
            .then(() => get(path))
            .finally(() => reads.delete(path)),
        );
      return reads.get(path);
    },
  };
}
