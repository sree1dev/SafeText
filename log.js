/* log.js
   Central diagnostic logger for SecureText
   Deterministic, bounded, copy-paste friendly
*/

(function () {
  const ENABLED = true;
  const MAX_LOGS = 500; // prevent memory runaway

  if (!ENABLED) {
    window.Log = {
      info() {},
      warn() {},
      error() {},
      dump() { return "LOGGING DISABLED"; }
    };
    return;
  }

  const logs = [];
  const startTime = Date.now();

  function ts() {
    return ((Date.now() - startTime) / 1000).toFixed(3) + "s";
  }

  function push(entry) {
    logs.push(entry);
    if (logs.length > MAX_LOGS) logs.shift();
  }

  function record(level, source, msg, data) {
    const entry = {
      t: ts(),
      lvl: level,
      src: source,
      msg,
      data: data ?? null
    };

    push(entry);

    const prefix = `[${entry.t}] [${entry.lvl}] [${entry.src}]`;
    if (level === "ERROR") console.error(prefix, msg, data ?? "");
    else if (level === "WARN") console.warn(prefix, msg, data ?? "");
    else console.log(prefix, msg, data ?? "");
  }

  window.Log = {
    info(src, msg, data) {
      record("INFO", src, msg, data);
    },
    warn(src, msg, data) {
      record("WARN", src, msg, data);
    },
    error(src, msg, data) {
      record("ERROR", src, msg, data);
    },
    dump() {
      return JSON.stringify(
        {
          count: logs.length,
          logs
        },
        null,
        2
      );
    },
    clear() {
      logs.length = 0;
    }
  };

  // --------------------
  // GLOBAL ERROR CAPTURE
  // --------------------
  window.addEventListener("error", (e) => {
    record("ERROR", "GLOBAL", e.message, {
      file: e.filename,
      line: e.lineno,
      col: e.colno,
      stack: e.error?.stack || null
    });
  });

  window.addEventListener("unhandledrejection", (e) => {
    record("ERROR", "PROMISE", "Unhandled rejection", {
      reason: e.reason?.message || e.reason,
      stack: e.reason?.stack || null
    });
  });

  record("INFO", "LOG", "initialized");
})();
