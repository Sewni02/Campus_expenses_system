// Runs async jobs ONE AT A TIME for the same key (different keys still run in parallel).
//
// Used for "check the balance, then save" flows. Without it, two requests from
// the same accountant that arrive at the same moment both read the same balance
// and both pass the check.
//
//   await withLock(`petty-cash:${userId}`, () => service.createExpense(user, body));
//
// NOTE: this lock lives inside ONE Node process. That is right for a normal cPanel /
// single-server setup. If you ever run several copies of the backend (clustering,
// multiple servers), use MongoDB transactions or a database lock instead.
const tails = new Map();

const withLock = (key, job) => {
  const previous = tails.get(key) || Promise.resolve();
  // Run after the previous job finishes, whether it succeeded or failed.
  const run = previous.then(job, job);
  const tail = run.catch(() => {});
  tails.set(key, tail);
  // Clean up so the Map does not grow forever.
  tail.then(() => {
    if (tails.get(key) === tail) tails.delete(key);
  });
  return run;
};

module.exports = { withLock };