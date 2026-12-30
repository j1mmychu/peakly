'use strict';

// Prefix every console line with an ISO timestamp. pm2 can also stamp logs
// (`time: true` in ecosystem.config.cjs); this covers `node proxy.js` and
// standalone snow/forecast runs the same way.

let installed = false;

function stamp() {
  return new Date().toISOString();
}

function wrap(method) {
  const original = console[method].bind(console);
  console[method] = (...args) => {
    if (args.length && typeof args[0] === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(args[0])) {
      original(...args);
      return;
    }
    original(stamp(), ...args);
  };
}

function install() {
  if (installed) return;
  installed = true;
  wrap('log');
  wrap('info');
  wrap('warn');
  wrap('error');
}

module.exports = { install, stamp };
