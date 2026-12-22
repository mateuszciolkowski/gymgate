import http from "node:http";

// supertest listens on every address at a random port and calls 127.0.0.1. macOS also hands out a port another program
// already holds on 127.0.0.1 only (Chrome, an editor), and then that program answers, usually 404. Ports below the range
// the system gives out at random (49152 and up on macOS, 32768 and up on Linux) are not taken that way.
const FIRST = 20_000;
const COUNT = 10_000;
let next = Math.floor(Math.random() * COUNT);

const listen = http.Server.prototype.listen;
http.Server.prototype.listen = function (this: http.Server, ...args: unknown[]) {
  if (args[0] === 0) args[0] = FIRST + (next++ % COUNT);
  return listen.apply(this, args as Parameters<typeof listen>);
} as typeof listen;
