// Emberwild: keyboard + mouse input with edge-triggered presses.
(function (global) {
  'use strict';

  const Input = {
    keys: {},
    pressed: {},
    mouse: { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 },
    anyKey: false,
    attach: function (canvas) {
      const self = this;
      window.addEventListener('keydown', function (e) {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (!self.keys[k]) self.pressed[k] = true;
        self.keys[k] = true;
        self.anyKey = true;
        if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) >= 0) e.preventDefault();
      });
      window.addEventListener('keyup', function (e) {
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        self.keys[k] = false;
      });
      canvas.addEventListener('mousemove', function (e) {
        const r = canvas.getBoundingClientRect();
        self.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
        self.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      });
      canvas.addEventListener('mousedown', function (e) {
        const r = canvas.getBoundingClientRect();
        self.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
        self.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
        self.mouse.down = true;
        self.mouse.clicked = true;
        self.mouse.clickX = self.mouse.x;
        self.mouse.clickY = self.mouse.y;
      });
      window.addEventListener('mouseup', function () { self.mouse.down = false; });
      window.addEventListener('blur', function () { self.keys = {}; });
    },
    down: function (k) { return !!this.keys[k]; },
    hit: function (k) { return !!this.pressed[k]; },
    consumeClick: function () {
      if (!this.mouse.clicked) return null;
      this.mouse.clicked = false;
      return { x: this.mouse.clickX, y: this.mouse.clickY };
    },
    endFrame: function () {
      this.pressed = {};
      this.anyKey = false;
      this.mouse.clicked = false;
    },
    // Virtual input for scripted playtests and screenshot presets.
    tapKey: function (k) { this.pressed[k] = true; this.keys[k] = true; this.anyKey = true; },
    releaseKey: function (k) { this.keys[k] = false; },
    tapClick: function (x, y) {
      this.mouse.x = x; this.mouse.y = y;
      this.mouse.clicked = true; this.mouse.clickX = x; this.mouse.clickY = y;
    },
  };

  global.EW = global.EW || {};
  global.EW.Input = Input;
})(typeof window !== 'undefined' ? window : globalThis);
