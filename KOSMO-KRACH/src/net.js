import { io } from 'socket.io-client';

/**
 * Thin wrapper around Socket.IO. All server pushes arrive through 'event',
 * 'snapshot' and 'youRespawned' so the game can handle them in one place.
 */
export class Net {
  constructor() {
    this.socket = null;
    this.handlers = new Map();
    this.connected = false;
    this.hasConnectedOnce = false;
    this.id = null;
  }

  on(event, fn) {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event).add(fn);
    return () => this.off(event, fn);
  }

  off(event, fn) {
    this.handlers.get(event)?.delete(fn);
  }

  _emitLocal(event, ...args) {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const fn of [...set]) {
      try { fn(...args); } catch (err) { console.error(`[net handler ${event}]`, err); }
    }
  }

  connect() {
    if (this.socket) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let settled = false;
      const socket = io({
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1200,
        reconnectionDelayMax: 5000,
        timeout: 10000,
      });
      this.socket = socket;
      socket.on('connect', () => {
        this.connected = true;
        this.id = socket.id;
        const first = !this.hasConnectedOnce;
        this.hasConnectedOnce = true;
        this._emitLocal('connect', { reconnected: !first });
        if (!settled) { settled = true; resolve(); }
      });
      socket.on('connect_error', (err) => {
        this._emitLocal('connect_error', err);
        if (!settled) { settled = true; reject(err); }
      });
      socket.on('disconnect', (reason) => {
        this.connected = false;
        this._emitLocal('disconnect', reason);
      });
      socket.on('snapshot', (data) => this._emitLocal('snapshot', data));
      socket.on('event', (evt) => this._emitLocal('event', evt));
      socket.on('youRespawned', (data) => this._emitLocal('youRespawned', data));
    });
  }

  join(name, opts = {}) {
    return new Promise((resolve) => {
      if (!this.socket) { resolve({ ok: false, reason: 'offline', message: 'Keine Verbindung zum Server.' }); return; }
      let done = false;
      const timer = setTimeout(() => {
        if (!done) { done = true; resolve({ ok: false, reason: 'timeout', message: 'Der Server antwortet nicht. Bitte erneut versuchen.' }); }
      }, 9000);
      this.socket.emit('join', { name, solo: !!opts.solo }, (res) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (res?.ok) this.id = res.id;
        resolve(res || { ok: false, reason: 'error', message: 'Beitritt fehlgeschlagen.' });
      });
    });
  }

  // Spielstand unter dem eigenen Spielernamen auf dem Server sichern.
  storeSave(name, save) {
    return new Promise((resolve) => {
      if (!this.socket?.connected) { resolve({ ok: false, reason: 'offline' }); return; }
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; resolve({ ok: false, reason: 'timeout' }); } }, 5000);
      this.socket.emit('save:store', { name, save }, (res) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(res || { ok: false, reason: 'error' });
      });
    });
  }

  emit(event, payload) {
    if (this.socket && this.socket.connected) this.socket.emit(event, payload);
  }

  disconnect() {
    try { this.socket?.disconnect(); } catch { /* ignore */ }
    this.socket = null;
    this.connected = false;
    this.hasConnectedOnce = false;
    this.id = null;
  }
}
