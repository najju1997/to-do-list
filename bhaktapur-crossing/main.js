// Page contract: window.READY, window.render(t), window.DUR, window.EV, window.TEXTS(t)
import { textures } from './engine/toon.js';
import * as film from './film.js';
const Q = new URLSearchParams(location.search);
const cv = document.getElementById('c'), g = cv.getContext('2d');
await Promise.all(['700 80px Oleo', '80px Slab', '500 40px Jost', '600 40px Jost'].map(f => document.fonts.load(f)));
textures();
window.DUR = film.DUR;
window.EV = film.events();
window.SRT = film.srtCues();
window.TEXTS = t => film.textsAt(t);
window.render = t => { g.setTransform(1, 0, 0, 1, 0, 0); film.renderFilm(g, t, Q); };
window.READY = true;
