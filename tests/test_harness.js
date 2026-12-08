(function (globalScope) {
  "use strict";

  const tests = [];

  function test(name, fn) {
    tests.push({ name, fn });
  }

  function assert(condition, message) {
    if (!condition) {
      throw new Error(message || "Assertion failed");
    }
  }

  function assertEqual(actual, expected, message) {
    if (actual !== expected) {
      throw new Error(
        `${message || "Expected equality"}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
      );
    }
  }

  function runAllTests() {
    let passed = 0;
    let failed = 0;

    for (let i = 0; i < tests.length; i += 1) {
      const entry = tests[i];
      try {
        entry.fn();
        passed += 1;
        print(`PASS: ${entry.name}`);
      } catch (err) {
        failed += 1;
        print(`FAIL: ${entry.name} -> ${err && err.stack ? err.stack : err}`);
      }
    }

    print(`\nSummary: ${passed} passed, ${failed} failed (total ${tests.length})`);
    if (failed > 0) {
      throw new Error(`${failed} test(s) failed`);
    }
  }

  globalScope.test = test;
  globalScope.assert = assert;
  globalScope.assertEqual = assertEqual;
  globalScope.runAllTests = runAllTests;
})(globalThis);
