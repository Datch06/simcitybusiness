// Just enough of a page to play the panels without a browser: elements, simple selectors, and where the keyboard is.
import fs from 'node:fs';
import path from 'node:path';
import { pieceDir } from '../src/core/delivery.js';
import { GameError } from '../src/core/errors.js';
import { FILE_ROUTE } from '../src/server/piece.js';
import { findRoute } from '../src/server/routes.js';

const data = (name) => name.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase());

// tag, #id, .class and [name] or [name='value'], alone or one inside the other. No other selector is understood.
function fits(node, compound) {
  const parts = compound.match(/^[\w-]+|#[\w-]+|\.[\w-]+|\[[^\]]+\]|:[\w-]+/g);
  return parts.every((part) => {
    if (part[0] === '#') return node.attrs.id === part.slice(1);
    if (part[0] === '.') return node.classList.contains(part.slice(1));
    if (part[0] === ':') return false;
    if (part[0] !== '[') return node.tag === part;
    const [name, value] = part.slice(1, -1).split('=');
    return value === undefined ? node.getAttribute(name) !== null : node.getAttribute(name) === value.slice(1, -1);
  });
}

export class Element {
  constructor(tag, page) {
    Object.assign(this, { tag, page, attrs: {}, listeners: {}, childNodes: [], parent: null, dataset: {}, value: '', scrollTop: 0 });
    this.style = { setProperty() {}, removeProperty() {} };
    const names = () => (this.attrs.class ?? '').split(' ').filter(Boolean);
    this.classList = {
      contains: (c) => names().includes(c),
      add: (c) => this.classList.toggle(c, true),
      remove: (c) => this.classList.toggle(c, false),
      toggle: (c, on = !names().includes(c)) => { this.attrs.class = [...names().filter((n) => n !== c), ...(on ? [c] : [])].join(' '); return on; },
    };
  }

  setAttribute(name, value) {
    this.attrs[name] = String(value);
    if (name.startsWith('data-')) this.dataset[data(name)] = String(value);
  }

  getAttribute(name) { return this.attrs[name] ?? null; }

  toggleAttribute(name, on) { if (on) this.setAttribute(name, ''); else delete this.attrs[name]; }

  set className(value) { this.attrs.class = value; }

  get id() { return this.attrs.id ?? ''; }

  get hidden() { return 'hidden' in this.attrs; }

  set hidden(on) { this.toggleAttribute('hidden', on); }

  get disabled() { return 'disabled' in this.attrs; }

  set disabled(on) { this.toggleAttribute('disabled', on); }

  get inert() { return 'inert' in this.attrs; }

  get children() { return this.childNodes.filter((c) => c instanceof Element); }

  get firstChild() { return this.childNodes[0] ?? null; }

  get lastChild() { return this.childNodes.at(-1) ?? null; }

  get textContent() { return this.childNodes.map((c) => (c instanceof Element ? c.textContent : c)).join(''); }

  set textContent(value) { this.replaceChildren(String(value)); }

  get isConnected() { return this === this.page.body || Boolean(this.parent?.isConnected); }

  get form() { return this.closest('form'); }

  adopt(nodes) {
    for (const node of nodes) if (node instanceof Element) { node.remove(); node.parent = this; }
    return nodes;
  }

  append(...nodes) { this.childNodes.push(...this.adopt(nodes)); }

  replaceChildren(...nodes) {
    for (const child of this.children) child.parent = null;
    this.childNodes = [];
    this.append(...nodes);
  }

  before(...nodes) {
    const at = this.parent.childNodes.indexOf(this);
    this.parent.childNodes.splice(at, 0, ...this.parent.adopt(nodes));
  }

  replaceWith(...nodes) { this.before(...nodes.flat()); this.remove(); }

  remove() {
    if (!this.parent) return;
    this.parent.childNodes.splice(this.parent.childNodes.indexOf(this), 1);
    this.parent = null;
  }

  all() { return [this, ...this.children.flatMap((c) => c.all())]; }

  contains(other) { return this.all().includes(other); }

  matches(selector) {
    return selector.split(',').some((one) => {
      const chain = one.trim().split(/\s+/);
      if (!fits(this, chain.pop())) return false;
      let node = this.parent;
      while (chain.length && node) {
        if (fits(node, chain.at(-1))) chain.pop();
        node = node.parent;
      }
      return !chain.length;
    });
  }

  closest(selector) {
    let node = this;
    while (node && !node.matches(selector)) node = node.parent;
    return node;
  }

  querySelectorAll(selector) { return this.all().slice(1).filter((n) => n.matches(selector)); }

  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }

  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }

  removeEventListener(type, listener) { this.listeners[type] = (this.listeners[type] ?? []).filter((l) => l !== listener); }

  // The event goes up the page, as in a browser. -> what the listeners answered
  fire(type, event = {}) {
    const told = { target: this, preventDefault() { told.defaultPrevented = true; }, ...event };
    const answers = [];
    for (let node = this; node; node = node.parent) {
      for (const listener of node.listeners[type] ?? []) answers.push(listener(Object.assign(told, { currentTarget: node })));
    }
    return Object.assign(Promise.all(answers), { event: told });
  }

  click() { return this.disabled ? null : this.fire('click'); }

  focus() { if (!this.disabled && !this.closest('[hidden], [inert]')) this.page.focused = this; }

  scrollIntoView() {}
}

// Puts the page in place of the browser for the time of one test, with the game of `company` behind the api.
export function openPage(t, company) {
  const names = ['document', 'Node', 'fetch', 'CSS'];
  const before = names.map((name) => globalThis[name]);
  t.after(() => names.forEach((name, i) => { globalThis[name] = before[i]; }));
  const page = {
    focused: null,
    documentElement: {},
    get activeElement() { return page.focused?.isConnected ? page.focused : page.body; },
    createElement: (tag) => new Element(tag, page),
    createElementNS: (_, tag) => new Element(tag, page),
    getElementById: (id) => page.body.all().find((n) => n.attrs.id === id) ?? null,
    querySelector: (selector) => page.body.querySelector(selector),
    addEventListener() {},
  };
  page.body = new Element('body', page);
  // A box of the page, by its id.
  page.box = (id, tag = 'div') => {
    const node = new Element(tag, page);
    node.setAttribute('id', id);
    page.body.append(node);
    return node;
  };
  globalThis.document = page;
  globalThis.Node = Element;
  // The window of a drawn piece. Left in place: the piece says it is drawn a moment after the test.
  globalThis.addEventListener ??= () => {};
  globalThis.removeEventListener ??= () => {};
  globalThis.CSS = { escape: (value) => value };
  // What the server says by itself: page.say('change', { state }).
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();
  page.say = (name, data) => writer.write(new TextEncoder().encode(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`)).catch(() => {});
  globalThis.fetch = async (target, { method = 'GET', body } = {}) => {
    if (target === '/api/live') return { ok: true, status: 200, body: stream.readable };
    if (target instanceof URL) return { ok: true, json: async () => JSON.parse(fs.readFileSync(target, 'utf8')) };
    const piece = FILE_ROUTE.exec(target.split('?')[0]);
    if (piece) {
      const name = new URL(target, 'http://127.0.0.1').searchParams.get('path');
      return new Response(fs.readFileSync(path.join(pieceDir(company, piece[1], name), name)));
    }
    const found = findRoute(method, target);
    try {
      const answer = JSON.parse(JSON.stringify(await found.run(company, body ? JSON.parse(body) : {}, found.id) ?? {}));
      return { ok: true, json: async () => answer };
    } catch (error) {
      // A refusal of the game reaches the page as the server would send it.
      if (!(error instanceof GameError)) throw error;
      return { ok: false, json: async () => ({ error: error.code, message: error.message }) };
    }
  };
  return page;
}
