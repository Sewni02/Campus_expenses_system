// Run with:  npm test
// Uses Node's built-in test runner - nothing extra to install.
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateAmount, validateQuantity, validatePassword, validateEmail, escapeHtml } = require('../utils/validators');

const status = (fn) => {
  try {
    fn();
  } catch (err) {
    return err.statusCode;
  }
  return null;
};

test('validateAmount accepts normal money values and rounds to 2 decimals', () => {
  assert.equal(validateAmount(1500), 1500);
  assert.equal(validateAmount('1500.50'), 1500.5);
  assert.equal(validateAmount(10.999), 11);
  assert.equal(validateAmount(0.1 + 0.2), 0.3);
});

test('validateAmount rejects zero, negatives, junk and huge numbers with a 400', () => {
  for (const bad of [0, -5, '-20', 'abc', 'Infinity', '1e3', '1,500', NaN, Infinity, 1e300, {}, [], null, undefined, '']) {
    assert.equal(status(() => validateAmount(bad)), 400, `should reject ${String(bad)}`);
  }
});

test('validateQuantity allows 0 but not negatives', () => {
  assert.equal(validateQuantity(0), 0);
  assert.equal(validateQuantity('2.5'), 2.5);
  assert.equal(status(() => validateQuantity(-1)), 400);
});

test('validatePassword enforces the signup rules', () => {
  assert.equal(validatePassword('abcdefg1'), 'abcdefg1');
  assert.equal(status(() => validatePassword('short1')), 400); // < 8
  assert.equal(status(() => validatePassword('onlyletters')), 400); // no number
  assert.equal(status(() => validatePassword('12345678')), 400); // no letter
  assert.equal(status(() => validatePassword('a1'.repeat(40))), 400); // > 72 bytes
  assert.equal(status(() => validatePassword({ $gt: '' })), 400); // not a string
});

test('validateEmail lower-cases and rejects non-strings (NoSQL injection guard)', () => {
  assert.equal(validateEmail('  Kasun@Uni.LK '), 'kasun@uni.lk');
  assert.equal(status(() => validateEmail({ $gt: '' })), 400);
  assert.equal(status(() => validateEmail('not-an-email')), 400);
});

test('escapeHtml neutralises markup', () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
});