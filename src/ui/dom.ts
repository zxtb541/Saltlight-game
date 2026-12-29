/** Small helpers. Views build their elements once; updates only touch what changed. */
import type { Game, State } from '../types';

export interface View { el: HTMLElement; update(s: State): void }
/** Runs an action on the game and redraws at once, so every tap is answered in the same frame. */
export type Do = (action: (g: Game) => void) => void;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, name = '', ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (name) el.className = name;
  el.append(...children);
  return el;
}

export function button(name: string, onTap: () => void, ...children: (Node | string)[]): HTMLButtonElement {
  const el = h('button', name, ...children);
  el.type = 'button';
  el.addEventListener('click', onTap);
  return el;
}

/** For steps that cannot be taken back: the first tap asks, and a second one soon after goes ahead. */
export function askTwice(ask: (asking: boolean) => void, go: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const settle = (): void => { if (timer !== null) clearTimeout(timer); timer = null; ask(false); };
  return () => {
    if (timer !== null) { settle(); go(); return; }
    timer = setTimeout(settle, 4000);
    ask(true);
  };
}

/** Starting over clears every night, wherever it is offered. */
export function restartButton(name: string, restart: () => void): HTMLButtonElement {
  const label = h('span', '');
  const ask = (asking: boolean): void => text(label, asking ? 'This clears every night. Tap again to do it' : 'Start again from the first night');
  ask(false);
  return button(name, askTwice(ask, restart), label);
}

export function text(el: Element, value: string): void {
  if (el.textContent !== value) el.textContent = value;
}
export function show(el: HTMLElement, visible: boolean): void {
  if (el.hidden === visible) el.hidden = !visible;
}
export function flag(el: Element, name: string, on: boolean): void {
  if (el.classList.contains(name) !== on) el.classList.toggle(name, on);
}
export function attr(el: Element, name: string, value: string): void {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}
/** Fills a bar from 0 to 1. */
export function fill(el: HTMLElement, share: number): void {
  const value = `scaleX(${Math.max(0, Math.min(1, share)).toFixed(3)})`;
  if (el.style.transform !== value) el.style.transform = value;
}
/** Plays a short CSS animation once, from the start. */
export function pulse(el: HTMLElement, name: string): void {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
  el.addEventListener('animationend', () => el.classList.remove(name), { once: true });
}
