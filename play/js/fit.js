// Phone fit: the game was laid out for tablets (the iPad is 768 points tall on its side, a Fire tablet 800). A phone on
// its side is only 375–430 points tall, so there the page is laid out as if the screen were FIT_HEIGHT tall and the
// viewport scales it down to fit. A typical iPhone (844 × 390) lays out at 1170 × 540 shown at 0.72, so a 60px button
// lands at about 43 points, close to Apple's 44-point touch minimum.
//
// Done with the viewport meta tag rather than CSS zoom or a transform, so taps, getBoundingClientRect and the canvas
// all stay in the one set of CSS pixels. Tablets (short side 600 points or more) keep the plain viewport.
//
// A plain script in <head>, not a module, so it runs before the first layout. main.js's unzoom safety net reads
// window.bbFit for the viewport to go back to.
(function () {
  'use strict';
  var FIT_HEIGHT = 540;  // the layout height a phone gets on its side
  var PHONE_MAX = 600;   // a screen whose short side is under this many points is a phone
  var meta = document.querySelector('meta[name=viewport]');
  if (!meta) return;
  var base = meta.content;
  var tail = ', user-scalable=no, viewport-fit=cover';

  function landscape() {
    // iOS reports screen.width and height as the upright size whichever way the phone is turned; window.orientation
    // (deprecated, but the one that works on iOS 16) says which way it is. Elsewhere fall back to the window's shape.
    if (typeof window.orientation === 'number') return Math.abs(window.orientation) === 90;
    return window.innerWidth > window.innerHeight;
  }

  function fit() {
    var shortSide = Math.min(screen.width, screen.height);
    var longSide = Math.max(screen.width, screen.height);
    var content = base;
    var scale = 1;
    if (shortSide > 0 && shortSide < PHONE_MAX) {
      scale = Math.min(1, shortSide / FIT_HEIGHT);
      // On its side the short side is the height; upright (phone browsers only: the app is landscape-only on
      // iPhone) it's the width, so the page lays out FIT_HEIGHT wide.
      var width = Math.round((landscape() ? longSide : shortSide) / scale);
      var s = scale.toFixed(4);
      content = 'width=' + width + ', initial-scale=' + s + ', minimum-scale=' + s + ', maximum-scale=' + s + tail;
    }
    window.bbFit = { content: content, scale: scale, phone: scale < 1 };
    document.documentElement.classList.toggle('phone', scale < 1);
    document.documentElement.style.setProperty('--fit-scale', String(scale)); // style.css scales the notch inset by it
    if (meta.content !== content) meta.content = content;
  }

  fit();
  window.addEventListener('orientationchange', function () { setTimeout(fit, 50); });
  window.addEventListener('resize', fit);
})();
