"""Score, foley and room tone for "How to Cross the Square" -> out/mix.wav (+ out/stems).
Run with the library's python from $LIB:  $LIB/.venv/bin/python mix.py
The timeline comes from events.json (exported from the page), so every sound sits on its picture frame."""
import os, sys, json
import numpy as np, soundfile as sf
from scipy.signal import sosfilt, butter

LIB = os.environ.get('LIB') or os.path.expanduser('~/lemo-opuscar')
sys.path.insert(0, LIB)
from core.audio import sampler as S
from core.audio.sfx import SR, add, limit, noise, bp, lp, hp, env_exp, t_, whoosh, thump, crash, pop, ding, radio, norm, brown

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out'); os.makedirs(OUT, exist_ok=True)
EVJ = json.load(open(os.path.join(HERE, 'events.json')))
EV = EVJ['ev']; DUR = 32.0
BEAT = 0.5; BAR = 2.0
SW = 0.64                                    # swung offbeat (fraction of a beat)
S.seed(11)
rng = np.random.default_rng(5)
N = int((DUR + 1.0) * SR)
def buf(): return np.zeros((N, 2), np.float32)
def at(ev, typ): return [e for e in ev if e['type'] == typ]

# ------------------------------------------------------------------ the score (cool-jazz combo, 120 bpm, F major)
CH = {  # chord: vibes voicing, bass root/3rd/5th
    'Fmaj7': dict(v=[57, 60, 64, 65], b=(41, 45, 48)), 'Dm7': dict(v=[57, 60, 62, 65], b=(38, 41, 45)),
    'Gm7': dict(v=[58, 62, 65, 67], b=(43, 46, 50)), 'C7': dict(v=[58, 60, 64, 67], b=(48, 52, 55)),
    'Bbmaj7': dict(v=[57, 62, 65, 70], b=(46, 50, 53)), 'Am7': dict(v=[57, 60, 64, 67], b=(45, 48, 52)),
    'D7': dict(v=[57, 60, 62, 66], b=(38, 42, 45)), 'Fmaj6': dict(v=[57, 62, 64, 65], b=(41, 45, 48)),
}
BARS = ['Fmaj7', 'Fmaj7', 'Gm7', 'C7', 'Fmaj7', 'Bbmaj7', 'Gm7', 'C7', 'Am7', 'D7', 'Gm7', None, None, 'Fmaj7', 'Gm7', 'Fmaj6']
# per-bar melody: (beat, midi, beats)
MEL = {
    2: [(0, 74, 1.5), (1.5, 77, .5), (2, 79, 1), (3, 77, 1)], 3: [(0, 76, 1), (1, 79, .5), (1.5, 76, .5), (2, 72, 2)],
    4: [(0, 77, 1.5), (1.5, 76, .5), (2, 72, 1), (3, 69, 1)], 5: [(0, 74, 1), (1, 77, 1), (2, 81, 2)],
    6: [(0, 79, 1.5), (1.5, 77, .5), (2, 74, 1), (3, 70, 1)], 7: [(0, 72, .5), (.5, 76, .5), (1, 79, 1), (2, 82, 1.5), (3.5, 79, .5)],
    8: [(0, 76, 1), (1, 72, 1), (2, 69, 2)], 9: [(0, 74, .5), (.5, 78, .5), (1, 81, 1), (2, 78, 1), (3, 74, 1)], 10: [(0, 79, 1), (1, 79, .5)],
    13: [(0, 81, 1.5), (1.5, 77, .5), (2, 76, 1), (3, 72, 1)], 14: [(0, 74, 1.5), (1.5, 70, .5), (2, 72, 2)], 15: [(0, 77, 4)],
}
def bt(bar, beat):                           # absolute time, swung when the beat has a half
    whole = int(np.floor(beat)); frac = beat - whole
    return bar * BAR + (whole + (SW if abs(frac - .5) < 1e-6 else frac)) * BEAT

ev = []                                      # (t, inst, pitch, dur, vel, pan[, gain])
def vib(t, notes, vel=.55, dur=1.6, pan=.15, spread=0.0):
    for i, p in enumerate(notes): ev.append((t + i * spread, 'vibraphone', p, dur, vel, pan, 1.0))
for b, ch in enumerate(BARS):
    if ch is None: continue
    c = CH[ch]; nx = BARS[b + 1] if b + 1 < len(BARS) and BARS[b + 1] else ch
    last = b == 15
    if b >= 1 and b <= 10 or b >= 13:        # walking pizzicato bass
        r, th, fi = c['b']; nr = CH[nx]['b'][0]
        app = nr - 1 if nr > r else nr + 1 if nr < r else r + 2
        notes = [r, th, fi, app] if not last else [r]
        vel = [.72, .6, .64, .58] if b < 9 else [.8, .7, .75, .72]
        if b == 10: notes = [43, 44]; vel = [.8, .85]
        for k, n in enumerate(notes): ev.append((bt(b, k), 'jazz_bass', n, 3.8 if last else .55, vel[k] if k < len(vel) else .6, -.1, 1.15))
    if b <= 10 or b >= 13:                   # vibraphone comping: beat 1 and the and-of-2
        sp = 0.012
        if b != 15: vib(bt(b, 0), c['v'], .5, 1.2, .2, sp)
        if 1 <= b <= 9 or b in (13, 14): vib(bt(b, 2.5) - BEAT * 0.0, c['v'], .38, .6, .2, sp)
    if b in MEL and b != 15:                 # melody: flute, with a muted trumpet taking bars 5-7
        for (beat, m, d) in MEL[b]:
            inst, mm = ('trumpet_mute', m - 12) if b in (5, 6, 7) else ('flute', m)
            ev.append((bt(b, beat), inst, mm, d * BEAT * .92, .5 + (.1 if b == 9 else 0), -.25, 1.0))
    if b == 15:
        ev.append((bt(15, 0), 'flute', 77, 2.6, .5, -.2, 1.0))
# drums: brushes (shaker + soft snare taps), hi-hat pedal on 2 and 4; bongos from the Rule 2 bars
for b in range(1, 11):
    for k in range(4):
        ev.append((bt(b, k), 'shaker', 'down', None, .22 if b < 9 else .3, .25, .9))
        ev.append((bt(b, k + .5), 'shaker', 'up', None, .14, .25, .9))
    for k in (1, 3): ev.append((bt(b, k), 'hihat', 'pedal', None, .4, .3, .8)); ev.append((bt(b, k), 'snare2', 'taps', None, .22, .1, .8))
    if b >= 5:
        for k, v, n in [(1.5, .4, 'bongo_high'), (2.5, .35, 'bongo_muted'), (3.5, .45, 'bongo_low_high_velocity')]:
            ev.append((bt(b, k), 'world_perc', n, None, v, -.35, .9))
for b in range(13, 15):
    for k in range(4):
        ev.append((bt(b, k), 'shaker', 'down', None, .22, .25, .9)); ev.append((bt(b, k + .5), 'shaker', 'up', None, .14, .25, .9))
    for k in (1, 3): ev.append((bt(b, k), 'hihat', 'pedal', None, .4, .3, .8))
ev.append((0.0, 'nepal_bells', None, None, .5, .1, 1.0))
# the final chord rings under the dead-still card
vib(bt(15, 0), [57, 62, 64, 65, 69, 74], .5, 3.4, .2, 0.02)
ev = [e for e in ev if e[0] < 32.0]
print('score events', len(ev))
music = S.render(ev, dur=DUR + 1.0, master=False)
music = S.room(music, size=.3, mix=.12)
music = np.pad(music, ((0, max(0, N - len(music))), (0, 0)))[:N].astype(np.float32)

# the diegetic radio: from 17.0 the band is heard through the man's transistor (band-passed, a little crunchy)
def smooth_gate(x, ranges, fade=0.02):
    g = np.ones(len(x), np.float32)
    for a, b in ranges:
        ia, ib, f = int(a * SR), int(b * SR), int(fade * SR)
        g[ia:ib] = 0
        if f and ia - f >= 0: g[ia - f:ia] = np.linspace(1, 0, f)
        if f and ib + f <= len(x): g[ib:ib + f] = np.linspace(0, 1, f)
    return x * g[:, None]
ra, rb = int(16.95 * SR), int(21.0 * SR)
rad = music.copy()
for c in (0, 1):
    seg = music[ra:rb, c].astype(np.float64)
    y = bp(seg, 420, 3200, 3); y = np.tanh(y * 2.2) / np.tanh(2.2)
    rad[ra:rb, c] = (y * 0.85).astype(np.float32)
x = np.ones(N, np.float32)
fa = int(0.18 * SR); x[:ra] = 0; x[ra:ra + fa] = np.linspace(0, 1, fa); x[ra + fa:rb] = 1; x[rb:] = 0
music = music * (1 - x)[:, None] + rad * x[:, None]
music = smooth_gate(music, [(21.0, 26.0)], 0.01)       # nothing from 21.0 until the card
sf.write(os.path.join(OUT, 'music.wav'), music, SR)

# ------------------------------------------------------------------ foley
fol = buf()
def tone(f, d, v=1.0, wave='sine'):
    tt = t_(d); ph = 2 * np.pi * np.cumsum(np.full(len(tt), f) if np.isscalar(f) else f) / SR
    return np.sin(ph) if wave == 'sine' else np.tanh(3 * np.sin(ph)) / np.tanh(3)
def horn(notes, d, v=1.0, bright=1.0):
    out = np.zeros(int(d * SR))
    for (t0, dur, f) in notes:
        n = int(dur * SR); tt = np.arange(n) / SR
        s = sum(a * np.sin(2 * np.pi * f * k * tt * (1 + 0.003 * j)) for k, a in [(1, 1), (2, .6), (3, .45), (4, .3), (5, .2)] for j in (-1, 0, 1)) / 3
        s = lp(s, 2600 * bright, 2) * np.minimum(1, tt / .012) * np.minimum(1, (dur - tt) / .04)
        i = int(t0 * SR); out[i:i + n] += s[:max(0, len(out) - i)] if i + n > len(out) else s
    return norm(out) * v
def coo(v=1.0):
    d = .55; tt = t_(d); out = np.zeros(len(tt))
    for t0, f in [(0, 420), (.26, 380)]:
        n = int(.24 * SR); u = np.arange(n) / SR; ff = f * (1 - .25 * u / .24)
        s = np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.sin(np.pi * u / .24) ** 1.5 * (1 + .5 * np.sin(2 * np.pi * 26 * u))
        out[int(t0 * SR):int(t0 * SR) + n] += s
    return norm(lp(out, 1800)) * v
def moo(v=1.0):
    d = 1.1; tt = t_(d); f = 118 - 26 * np.minimum(1, tt / d) + 3 * np.sin(2 * np.pi * 5 * tt)
    ph = 2 * np.pi * np.cumsum(f) / SR; src = sum(np.sin(ph * k) / k ** .8 for k in range(1, 18))
    y = bp(src, 450, 750, 2) * 1.2 + bp(src, 1000, 1500, 2) * .5 + lp(src, 300) * .4
    e = np.minimum(1, tt / .12) * np.minimum(1, (d - tt) / .35)
    return norm(y * e) * v
def boing(v=1.0, f0=260):
    d = .6; tt = t_(d); f = f0 * (1 + .9 * np.exp(-tt * 9) * np.cos(2 * np.pi * 7 * tt) * .5 + .7 * np.exp(-tt * 6))
    return norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 5)) * v
def slide(d, f0, f1, v=1.0):
    tt = t_(d); f = f0 * (f1 / f0) ** (tt / d) + 14 * np.sin(2 * np.pi * 6 * tt)
    return norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, tt / .05) * np.minimum(1, (d - tt) / .12)) * v
def flutter(d, v=1.0):
    tt = t_(d); am = np.clip(np.sin(2 * np.pi * 13 * tt), 0, 1) ** 2
    return norm(bp(noise(d), 700, 2600, 2) * am * np.sin(np.pi * tt / d) ** .6) * v
def swish(d=.3, lo=500, hi=4500, v=1.0):
    tt = t_(d); n = noise(d); out = np.zeros_like(n)
    for i in range(0, len(n), 480):
        j = min(len(n), i + 480); f = lo * (hi / lo) ** (i / len(n)); out[i:j] = bp(n[max(0, i - 2000):j], f * .6, f * 1.5)[-(j - i):]
    return norm(out * np.sin(np.pi * tt / d) ** 1.4) * v
def pen(d=.16, v=1.0):
    tt = t_(d); return norm(bp(noise(d), 1500, 5500, 2) * (.5 + .5 * np.sin(2 * np.pi * 55 * tt)) * np.sin(np.pi * tt / d)) * v
def snap(v=1.0):
    d = .09; tt = t_(d); return norm(hp(noise(d), 2200) * env_exp(d, .012) + np.sin(2 * np.pi * 1700 * tt) * env_exp(d, .01) * .4) * v
def tap(f=190, v=1.0):
    d = .12; tt = t_(d); return norm(np.sin(2 * np.pi * f * tt * (1 - .2 * tt / d)) * env_exp(d, .03) + lp(noise(d), 1800) * env_exp(d, .006) * .5) * v
def fitn(x, n): x = np.asarray(x); return np.pad(x, (0, max(0, n - len(x))))[:n]
def stamp(v=1.0, f=90):
    n = int(.35 * SR); return norm(fitn(thump(1, f), n) + .5 * fitn(hp(noise(.1), 1500) * env_exp(.1, .012), n)) * v
def rubber(v=1.0):
    n = int(.35 * SR); return norm(fitn(lp(thump(1, 140), 900), n) * .9 + .35 * fitn(bp(noise(.06), 600, 2500) * env_exp(.06, .01), n)) * v
def inflate(v=1.0):
    d = .55; tt = t_(d); y = swish(d, 300, 3200, 1.0) * (tt / d) ** .7
    sq = slide(.18, 900, 2600, .5); y[int(.34 * SR):int(.34 * SR) + len(sq)] += sq[:len(y) - int(.34 * SR)]
    return norm(y) * v
def engine(d, f0, f1, v=1.0):
    tt = t_(d); f = np.linspace(f0, f1, len(tt)); ph = 2 * np.pi * np.cumsum(f) / SR
    s = sum(np.sin(ph * k) / k for k in (1, 2, 3, 4, 6)) * (.7 + .3 * np.sin(2 * np.pi * 21 * tt)); s += lp(noise(d), 400) * .4
    return norm(lp(s, 900)) * v
def shutter(v=1.0):
    d = .22; out = np.zeros(int(d * SR)); a = hp(noise(.03), 1800) * env_exp(.03, .006); b = hp(noise(.03), 1200) * env_exp(.03, .008)
    out[:len(a)] += a; out[int(.09 * SR):int(.09 * SR) + len(b)] += b * .8
    return norm(out) * v
def put(sound, t, g=1.0, pan=0.0): add(fol, sound.astype(np.float32), t, g, pan)

for e in EV:
    t, ty = e['t'], e['type']
    if ty == 'stamp': put(stamp(1.0), t, .7 if not e.get('big') else .9); put(swish(.14, 1500, 5000, .6), t - .03, .25)
    elif ty == 'horn':
        far = e.get('far')
        s = horn([(0, .2, 440), (.24, .75, 554)], 1.2, 1.0, .6 if far else 1.0)
        put(lp(s, 1500) if far else s, t, .3 if far else .5, -.6)
    elif ty == 'header': put(swish(.35, 400, 3000, .7), t + .05, .3)
    elif ty == 'iris': put(swish(.42, 900, 6000, 1), t, .35, 0)
    elif ty == 'pip': put(ding(.6) * .6, t, .28, -.3 if e['n'] == 1 else .3); put(tap(1100, .5), t, .2)
    elif ty == 'ding': vib_t = t
    elif ty == 'flock': put(flutter(e['dur'], 1), t, .35, 0.5); put(flutter(e['dur'] * .9, 1), t + .08, .22, -.4)
    elif ty == 'pigeon_land': put(tap(120, 1), t, .35); put(flutter(.25, .7), t - .2, .3); put(coo(.8), t + .15, .3, -.3)
    elif ty == 'phone_up': put(tap(900, .5), t, .2, .3)
    elif ty == 'click': put(shutter(1), t, .38, .3)
    elif ty == 'step': put(tap(150, 1), t, .5, -.2); put(tap(700, .4), t, .22, -.2)
    elif ty == 'cow_in':
        for k in range(int(e['dur'] / .27)): put(tap(95 + 15 * (k % 2), 1), t + k * .27, .22 + .12 * k / 5, -.5 + .6 * k * .27 / e['dur'])
    elif ty == 'bump': put(rubber(1), t, .9); put(thump(1, 60), t, .5)
    elif ty == 'moo': put(moo(1), t + .08, .5, -.3)
    elif ty == 'boing': put(boing(1), t, .35, .2)
    elif ty == 'callout': put(pop(1), t, .35, .4)
    elif ty == 'phones_on': put(tap(240, 1), t + .25, .5, .1); put(swish(.25, 700, 3500, .6), t, .25); put(snap(.6), t + .3, .15)
    elif ty == 'dance': put(tap(110, .8), t, .22, .1)
    elif ty == 'snap': put(snap(1), t, .3, -.3)
    elif ty == 'impact':
        put(horn([(0, 1.1, 392), (0, 1.1, 494), (0, 1.1, 587)], 1.3, 1.0, 1.2), t, .85, -.1)
        put(crash(1), t, .75); put(thump(1, 52), t, 1.0); put(rubber(1), t, .7)
    elif ty == 'truck_out':
        put(engine(1.3, 80, 38, 1), t - .02, .55, 0.0); put(whoosh(.7, 1), t, .7, .2)
    elif ty == 'fall': put(slide(e['dur'], 1900, 520, .5), t, .22, .1); put(flutter(e['dur'] * .8, .5), t + .1, .15, .0)
    elif ty == 'prop_land':
        if e.get('radio'): put(tap(900, 1), t, .3, -.4); put(tap(300, 1), t + .08, .3, -.4)
        else: put(tap(520, 1), t, .3, -.7); put(tap(380, 1), t + .1, .2, -.7)
    elif ty == 'land': put(thump(1, 48), t, .6); put(swish(.18, 300, 1500, .6), t - .1, .3)
    elif ty == 'coo': put(coo(1), t, .22, .0)
    elif ty == 'inflate': put(inflate(1), t, .5)
    elif ty == 'pop': put(pop(1), t, .8); put(boing(1, 200), t, .2)
    elif ty == 'wipe': put(swish(.4, 500, 4500, 1), t - .02, .5)
    elif ty == 'rubber': put(rubber(1), t, .55, .0)
    elif ty == 'tick': put(pen(.18, 1), t - .05, .35, .3)
    elif ty == 'iris_out': put(swish(.5, 6000, 700, 1), t, .5)

# vibraphone accents on the same events: headers, the thumbs-up ding, one chord per ticked rule, and the title stab
VIBES = buf()
chords = {'r1': [58, 62, 65, 67], 'r2': [57, 62, 65, 70], 'r3': [58, 60, 64, 67, 70]}
accent = [(0.0, [53, 57, 60, 64, 69], .6), (4.0, chords['r1'], .5), (10.0, chords['r2'], .5), (16.0, chords['r3'], .5), (25.5, [84, 88], .55),
          (27.0, [x + 12 for x in chords['r1']], .5), (27.5, [x + 12 for x in chords['r2']], .5), (28.0, [x + 12 for x in chords['r3']], .5)]
ve = []
for t0, notes, v in accent:
    for i, p in enumerate(notes): ve.append((t0 + i * .014, 'vibraphone', p, 1.8, v, .2, 1.0))
va = S.render(ve, dur=DUR + 1.0, master=False); va = np.pad(va, ((0, max(0, N - len(va))), (0, 0)))[:N]
va[:int(0.0)] = 0
VIBES += va.astype(np.float32)
# the first four of those (title stab, headers) are in the music grid already as chords; keep the full set but quiet the two that double the comping
VIBES[int(3.9 * SR):int(4.0 * SR)] *= 1.0

# ------------------------------------------------------------------ ambience (room tone, a bell, an engine far away that rises)
amb = buf()
tone_ = lp(brown(DUR + 1.0), 700) * .05
amb[:len(tone_), 0] += tone_[:N]; amb[:len(tone_), 1] += np.roll(tone_, 700)[:N]
e18 = engine(2.5, 36, 44, 1) * np.linspace(0, 1, int(2.5 * SR)) ** 2
add(amb, e18.astype(np.float32), 18.5, .07, -.5)
amb = smooth_gate(amb, [(21.0, 22.0)], 0.01)

# ------------------------------------------------------------------ mix
fol = smooth_gate(fol, [(21.0, 22.0)], 0.0)      # nothing is allowed inside the silence
VIBES = smooth_gate(VIBES, [(21.0, 25.4)], 0.01)
VIBES = smooth_gate(VIBES, [(25.6, 26.0)], 0.0) if False else VIBES
mixd = music * 1.0 + VIBES * .9 + fol * .75 + amb
mixd[:, 0] = limit(mixd[:, 0], .92); mixd[:, 1] = limit(mixd[:, 1], .92)
sf.write(os.path.join(OUT, 'mix.wav'), mixd.astype(np.float32)[:int(DUR * SR)], SR)
for nme, b in [('foley', fol), ('ambience', amb), ('vibes', VIBES)]: sf.write(os.path.join(OUT, nme + '.wav'), b[:int(DUR * SR)], SR)
# silence check: energy inside the two windows
for a, b in [(21.02, 21.98), (24.05, 24.65)]:
    seg = mixd[int(a * SR):int(b * SR)]; print(f'RMS {a}-{b}: {20 * np.log10(np.sqrt((seg ** 2).mean()) + 1e-9):.1f} dBFS')
print('credits:'); print(S.credits(['vibraphone', 'flute', 'trumpet_mute', 'jazz_bass', 'world_perc', 'shaker', 'snare2', 'hihat', 'nepal_bells']))
