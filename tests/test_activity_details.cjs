const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");

class Element {
  constructor() {
    this.children = [];
    this.listeners = {};
    this.classes = new Set();
    this.classList = {
      add: (name) => this.classes.add(name),
      remove: (name) => this.classes.delete(name),
      toggle: (name, force) => force ? this.classes.add(name) : this.classes.delete(name),
      contains: (name) => this.classes.has(name),
    };
  }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  appendChild(child) { this.children.push(child); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute() {}
  focus() {}
  showModal() { this.open = true; }
  close() {
    this.open = false;
    this.listeners.close?.();
  }
}

function setup() {
  const elements = new Map();
  const get = (id) => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  const select = get("activity");
  select.options = [{}];
  const signupButton = new Element();
  get("signup-form").querySelector = () => signupButton;
  const document = {
    getElementById: get,
    createElement: () => new Element(),
    addEventListener: (event, callback) => callback(),
  };
  let activities = {
    Chess: {
      description: "Play chess",
      category: "Indoor",
      schedule: "Fridays",
      max_participants: 4,
      participants: ["student@example.com"],
    },
    Hiking: {
      description: "Walk outdoors",
      category: "Outdoor",
      schedule: "Saturdays",
      max_participants: 8,
      participants: [],
    },
  };
  let fail = false;
  const fetch = async () => ({
    ok: !fail,
    status: fail ? 500 : 200,
    json: async () => activities,
  });
  runInNewContext(readFileSync("src/static/app.js", "utf8"), {
    document, fetch, console: { error() {} },
  });
  return { get, setActivities: (value) => { activities = value; }, fail: () => { fail = true; } };
}

test("activity details show fresh participants and handle empty or failed requests", async () => {
  const { get, setActivities, fail } = setup();
  await new Promise(setImmediate);
  const [chessCard, hikingCard] = get("activities-list").children;
  const chessButton = chessCard.children[2];
  const hikingButton = hikingCard.children[2];

  setActivities({
    Chess: {
      description: "Play chess",
      category: "Indoor",
      schedule: "Fridays",
      max_participants: 4,
      participants: ["new@example.com"],
    },
    Hiking: {
      description: "Walk outdoors",
      category: "Outdoor",
      schedule: "Saturdays",
      max_participants: 8,
      participants: [],
    },
  });
  await chessButton.listeners.click();
  assert.equal(get("activity-dialog-title").textContent, "Chess");
  assert.equal(get("activity-dialog-availability").textContent, "3 spots left");
  assert.equal(get("activity-dialog-participants").children[0].textContent, "new@example.com");
  assert.equal(get("activity-dialog-empty").classList.contains("hidden"), true);

  get("activity-dialog-close").listeners.click();
  await hikingButton.listeners.click();
  assert.equal(get("activity-dialog-participants").children.length, 0);
  assert.equal(get("activity-dialog-empty").classList.contains("hidden"), false);

  get("activity-dialog-close").listeners.click();
  fail();
  await chessButton.listeners.click();
  assert.match(get("activity-dialog-status").textContent, /Failed to load/);
  assert.equal(get("activity-dialog-content").classList.contains("hidden"), true);
});
