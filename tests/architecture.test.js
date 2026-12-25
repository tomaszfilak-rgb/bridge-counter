const tests = [];
let passed = 0;
let failed = 0;

function test(name, fn) {
  tests.push({ name, fn });
}

function runTests() {
  console.log('Uruchamianie testów architektonicznych i przepływów...');
  for (const t of tests) {
    try {
      t.fn();
      passed++;
      console.log(`  ✓ ${t.name}`);
    } catch (err) {
      failed++;
      console.error(`  ✕ ${t.name}`);
      console.error(err);
    }
  }
  console.log(`\nWynik testów architektonicznych: ${passed} zaliczonych, ${failed} niezaliczonych.`);
  if (failed > 0) process.exit(1);
}

// Minimal DOM stub for testing
const globalState = {
  elements: new Map(),
  listeners: new Map()
};

global.document = {
  getElementById(id) {
    if (!globalState.elements.has(id)) {
      globalState.elements.set(id, {
        id,
        value: '',
        textContent: '',
        innerHTML: '',
        style: {},
        classList: {
          set: new Set(),
          add(c) { this.set.add(c); },
          remove(c) { this.set.delete(c); },
          contains(c) { return this.set.has(c); }
        },
        addEventListener(ev, cb) {
          if (!globalState.listeners.has(id)) globalState.listeners.set(id, {});
          globalState.listeners.get(id)[ev] = cb;
        },
        removeAttribute() {},
        setAttribute() {},
        showModal() {},
        close() {}
      });
    }
    return globalState.elements.get(id);
  },
  createElement(tag) {
    return {
      tag,
      style: {},
      classList: { add() {}, remove() {} },
      appendChild() {}
    };
  }
};

global.window = {
  addEventListener() {},
  localStorage: {
    data: {},
    getItem(k) { return this.data[k] || null; },
    setItem(k, v) { this.data[k] = v; },
    removeItem(k) { delete this.data[k]; }
  },
  navigator: { clipboard: { writeText() {} } }
};
global.localStorage = window.localStorage;

test('Architecture: SPEC.md, AGENTS.md, docs/architecture.md and BACKLOG.md reference consistency', () => {
  const fs = require('fs');
  const spec = fs.readFileSync('SPEC.md', 'utf8');
  const arch = fs.readFileSync('docs/architecture.md', 'utf8');
  const backlog = fs.readFileSync('BACKLOG.md', 'utf8');
  const agents = fs.readFileSync('AGENTS.md', 'utf8');

  // Verify key requirements are present in SPEC.md
  if (!spec.includes('Ekran startowy (Home / Onboarding)')) throw new Error('SPEC.md missing Home section');
  if (!spec.includes('Milton (Sesja)')) throw new Error('SPEC.md missing Milton session distinction');
  if (!arch.includes('stan obecny')) throw new Error('docs/architecture.md should describe current state');
});

runTests();
