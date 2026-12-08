import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../../public/skumic/games/fighter-touch.js', import.meta.url), 'utf8');

export function fixture({ portrait = false, coarse = true, launchHidden = true, captureThrows = false } = {}) {
  class Target {
    constructor() { this.listeners = new Map(); }
    addEventListener(type, handler) {
      const list = this.listeners.get(type) ?? [];
      list.push(handler);
      this.listeners.set(type, list);
    }
    emit(type, properties = {}) {
      const event = { type, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...properties };
      for (const handler of [...(this.listeners.get(type) ?? [])]) handler(event);
      return event;
    }
    dispatchEvent(event) { this.emit(event.type, event); return true; }
  }
  const elements = [];
  class Element extends Target {
    constructor(tagName = 'div') {
      super();
      this.tagName = tagName;
      this.className = '';
      this.children = [];
      this.parentElement = null;
      this.dataset = {};
      this.hidden = false;
      this.attributes = new Map();
      this.captured = new Set();
      this.focused = false;
      this.variables = new Map();
      this.style = { setProperty: (name, value) => this.variables.set(name, value) };
      this.classList = {
        contains: name => this.className.split(/\s+/).includes(name),
        add: name => { this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), name])].join(' '); },
        remove: name => { this.className = this.className.split(/\s+/).filter(value => value !== name).join(' '); },
      };
      elements.push(this);
    }
    detach() {
      if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this);
    }
    append(child) { child.detach(); child.parentElement = this; this.children.push(child); }
    after(child) {
      child.detach();
      const siblings = this.parentElement.children;
      siblings.splice(siblings.indexOf(this) + 1, 0, child);
      child.parentElement = this.parentElement;
    }
    setAttribute(name, value) { this.attributes.set(name, value); }
    focus() { this.focused = true; }
    getBoundingClientRect() { return { left: 50, top: 50, width: 100, height: 100 }; }
    setPointerCapture(pointer) {
      if (captureThrows) throw new Error('Pointer is no longer active');
      this.captured.add(pointer);
    }
    hasPointerCapture(pointer) { return this.captured.has(pointer); }
    releasePointerCapture(pointer) {
      this.captured.delete(pointer);
      this.emit('lostpointercapture', { pointerId: pointer });
    }
  }
  const window = new Target(), document = new Target();
  const screen = new Target(), orientation = new Target();
  screen.matches = coarse;
  orientation.matches = portrait;
  document.hidden = false;
  document.fullscreenElement = null;
  const root = new Element(), fightSpace = new Element(), player = new Element('section');
  const canvas = new Element('canvas'), launch = new Element();
  launch.hidden = launchHidden;
  root.append(fightSpace);
  fightSpace.append(player);
  player.append(canvas);
  player.append(launch);
  const known = { game: canvas, launch, player };
  document.getElementById = id => known[id];
  document.createElement = name => new Element(name);
  const mutations = [];
  const events = [], pressed = new Set();
  let keyboardHook;
  canvas.dispatchEvent = event => {
    events.push({ type: event.type, key: event.key, code: event.code, keyCode: event.keyCode });
    if (event.type === 'keydown') pressed.add(event.key);
    if (event.type === 'keyup') pressed.delete(event.key);
    keyboardHook?.(event);
    return true;
  };
  const context = vm.createContext({
    document,
    matchMedia: query => query.includes('orientation') ? orientation : screen,
    addEventListener: window.addEventListener.bind(window),
    MutationObserver: class {
      constructor(callback) { mutations.push(callback); }
      observe() {}
    },
    KeyboardEvent: class { constructor(type, options) { this.type = type; Object.assign(this, options); } },
  });
  vm.runInContext(source, context, { filename: 'fighter-touch-under-test.js' });
  const controls = elements.find(element => element.className === 'fighter-touch');
  const stick = elements.find(element => element.className === 'fighter-joystick');
  const buttons = Object.fromEntries(elements.filter(element => element.dataset.action).map(element => [element.dataset.action, element]));
  function pointer(target, type, id = 1, x = 0, y = 0, button = 0) {
    return target.emit(type, { pointerId: id, button, clientX: 100 + x * 50, clientY: 100 + y * 50 });
  }
  function status(detail) { window.emit('skumic:status', { detail }); }
  return {
    controls, stick, buttons, events, pressed, canvas, root, player, document, window, screen, orientation,
    pointer, status,
    fight: () => status({ menu: false, guide: false, paused: false }),
    setLaunch(hidden) { launch.hidden = hidden; for (const callback of mutations) callback(); },
    onKeyboard(callback) { keyboardHook = callback; },
  };
}

