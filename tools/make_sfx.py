"""Synthesize every sound effect from scratch: no samples, nothing to license.

Usage: python tools/make_sfx.py   (needs numpy, scipy and ffmpeg)

Tonal sounds use the E major pentatonic scale, the key of the song.
"""
import subprocess, tempfile
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import fftconvolve

SR = 44100
OUT = Path(__file__).resolve().parent.parent / "public/audio/sfx"
R = np.random.default_rng(7)
PENTA = [0, 2, 4, 7, 9]
def note(i, base=659.26):  # scale step above E5
    return base * 2 ** ((PENTA[i % 5] + 12 * (i // 5)) / 12)
def T(d): return np.arange(int(d * SR)) / SR
def smooth(t, a, b): return np.clip((t - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((t - a) / (b - a), 0, 1))
def env(t, a, d): return np.minimum(t / a, 1) * np.exp(-np.maximum(t - a, 0) / d)

class Mix:
    def __init__(self, dur): self.x = np.zeros((int(dur * SR), 2))
    def add(self, s, at=0.0, gain=1.0, pan=0.0):
        i = int(at * SR); s = s[: max(0, len(self.x) - i)]
        self.x[i:i + len(s), 0] += s * gain * np.cos((pan + 1) * np.pi / 4)
        self.x[i:i + len(s), 1] += s * gain * np.sin((pan + 1) * np.pi / 4)
        return self
    def reverb(self, wet=0.25, tail=1.2):
        t = T(tail); n = len(self.x)
        for ch in range(2):
            ir = R.standard_normal(len(t)) * np.exp(-t / (tail / 5)) * smooth(t, 0, 0.012)
            ir = np.convolve(ir, np.ones(5) / 5, "same"); ir /= np.sqrt((ir ** 2).sum())
            self.x[:, ch] += wet * fftconvolve(self.x[:, ch], ir)[:n]
        return self

def bell(f, d=0.9, bright=1.0):
    t = T(d * 3); o = np.zeros_like(t)
    for ratio, amp, dec in ((1, 1, 1), (2.0, .28 * bright, .6), (2.76, .3 * bright, .38), (5.4, .14 * bright, .16)):
        if f * ratio < 15000: o += amp * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t / (d * dec * .45))
    return o * np.minimum(t / .002, 1) * smooth(-t, -t[-1], -t[-1] * .8)
def pad(f, d, rise=.5):
    t = T(d); o = sum(np.sin(2 * np.pi * f * k * det * t + R.uniform(0, 6)) / k ** 1.6 for k in (1, 2, 3) for det in (.997, 1, 1.003))
    return o * smooth(t, 0, rise) * (1 - smooth(t, d - .9, d)) / 4
def noise(d, center, width):
    """Noise whose band follows center(t) in Hz; width in octaves."""
    n = int(d * SR); hop = 512; size = 2048; win = np.hanning(size); out = np.zeros(n + size); fr = np.fft.rfftfreq(size, 1 / SR) + 1
    for i in range(0, n, hop):
        c = center(i / SR); w = width(i / SR) if callable(width) else width
        spec = np.fft.rfft(R.standard_normal(size) * win) * np.exp(-.5 * (np.log2(fr / c) / w) ** 2)
        out[i:i + size] += np.fft.irfft(spec) * win / np.sqrt(c * w / 3000)
    return out[:n] / 12
def glide(f, amp, harm=((1, 1),)):
    ph = 2 * np.pi * np.cumsum(f) / SR
    return sum(a * np.sin(k * ph) for k, a in harm) * amp

def save(name, mix, peak=.7, rate="96k"):
    x = mix.x if isinstance(mix, Mix) else np.column_stack([mix, mix])
    x = x - x.mean(0); n = int(.3 * SR) if name != "purr" else int(.012 * SR); x[-n:] *= np.linspace(1, 0, n)[:, None]
    x = x / np.abs(x).max() * peak
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        wavfile.write(f.name, SR, (x * 32767).astype(np.int16))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f.name, "-map_metadata", "-1", "-fflags", "+bitexact",
                        "-flags:a", "+bitexact", "-b:a", rate, "-write_id3v1", "0", "-id3v2_version", "0", str(OUT / f"{name}.mp3")], check=True)

def sparkle(m, a, b, n, lo=5, hi=14, gain=.2):
    for i in range(n): m.add(bell(note(int(R.integers(lo, hi))), .35, .6), a + (b - a) * (i + R.random()) / n, gain * R.uniform(.5, 1), R.uniform(-.8, .8))
    return m

OUT.mkdir(parents=True, exist_ok=True)

# --- the mage's spells ---
m = Mix(3.4); t = T(3)
m.add(noise(3, lambda s: 900 + 1500 * np.sin(s * 2.1) ** 2 + 500 * s, .45) * smooth(t, 0, .5) * (1 - smooth(t, 1.7, 3)), 0, .9)
save("snowflake-storm", sparkle(m, .1, 2.2, 16).reverb(.3))

m = Mix(2.6)
for i in range(11):
    at = .3 + .09 * i + R.uniform(0, .04)
    m.add(bell(note(3 + i) * 1.0, .5, 1.6), at, .4, R.uniform(-.7, .7))
    c = T(.03); m.add(R.standard_normal(len(c)) * np.exp(-c / .004), at, .16, R.uniform(-.7, .7))
save("ice-crystals", m.reverb(.3))

m = Mix(4.4)
for i, (s, at) in enumerate(((-5, 0), (-3, .25), (0, .5), (2, .8), (5, 1.2))): m.add(pad(note(s + 5, 329.63 / 2), 3.6 - at * .5, .8), at, .5, (-1) ** i * .5)
save("aurora-magic", sparkle(m, 1, 3.2, 10, gain=.14).reverb(.4))

m = Mix(3)
for i, at in enumerate((.1, .55, .95, 1.45)):
    d = .75; t = T(d); m.add(noise(d, lambda s: 5200 * 2 ** (-2.1 * s / d), .3) * smooth(t, 0, .12) * (1 - smooth(t, .15, d)), at, .7, -.6 + .4 * i)
    m.add(bell(note(12 - i), .5), at + .05, .4, -.6 + .4 * i)
save("shooting-stars", m.reverb(.3))

m = Mix(3.6)
for i in range(13): m.add(bell(note(i), .7), .45 + .15 * i, .42, -.6 + .1 * i)
for s in (10, 12, 13): m.add(bell(note(s), 1.4), 2.45, .4)
save("christmas-enchantment", m.reverb(.3))

m = Mix(3)
t = T(1.5); m.add(noise(1.5, lambda s: 500 + 900 * s, .5) * smooth(t, 0, .3) * (1 - smooth(t, 1, 1.5)), .2, .4)
for i in range(26):
    at = .35 + 1.15 * R.random(); c = T(.05); m.add(noise(.05, lambda s: R.uniform(2200, 6000), .3) * np.exp(-c / .009), at, 1.2, R.uniform(-.7, .7))
for i, s in enumerate((0, 3, 5, 8)): m.add(bell(note(s), 1.1, 1.4), 1.45 + .05 * i, .5, -.4 + .25 * i)
save("ice-sculpture", m.reverb(.35))

m = Mix(3.2)
for i in range(5):
    d = 1.4; t = T(d); beat = .5 + .5 * np.sin(2 * np.pi * (9 + i) * t)
    m.add(noise(d, lambda s: 2600 + 500 * i, .4) * beat ** 3 * smooth(t, 0, .2) * (1 - smooth(t, .7, d)), .3 * i, .3, -.8 + .4 * i)
for i, s in enumerate((7, 9, 8, 11, 10, 12)): m.add(bell(note(s), .45, .5), .15 + .3 * i, .33, (-1) ** i * .5)
save("frozen-butterflies", m.reverb(.3))

m = Mix(3.8)
for s in (0, 2, 3): m.add(pad(note(s, 329.63), 3.4, .6), .1, .4, (s - 1.5) * .3)
for i, s in enumerate((3, 5, 7, 8, 10)): m.add(bell(note(s), 1.0, .6), .5 + .2 * i, .45, -.4 + .2 * i)
save("frozen-heart", m.reverb(.35))

# --- the tree ---
def jingle(m, at, gain=1.0):
    t = T(.3)
    for f in R.uniform(4200, 9500, 14): m.add(np.sin(2 * np.pi * f * t) * np.exp(-t / .055) * np.minimum(t / .001, 1), at + R.uniform(0, .012), .07 * gain, R.uniform(-.5, .5))
m = Mix(2.4)
for i in range(6): jingle(m, .02 + .2 * i, 1 if i % 2 == 0 else .55)
for i, s in enumerate((5, 7, 8, 10)): m.add(bell(note(s), .8), .02 + .2 * i, .34, -.3 + .2 * i)
save("tree", m.reverb(.25))

m = Mix(2.4); t = T(1.8)
m.add(noise(1.8, lambda s: 1500 - 500 * s, .7) * smooth(t, 0, .1) * (1 - smooth(t, .4, 1.8)), 0, .9)
for i in range(3):
    c = T(.25); m.add(noise(.25, lambda s: 320, .5) * env(c, .01, .06), .5 + .28 * i, 1.0, -.3 + .3 * i); jingle(m, .1 * i, .5)
save("snow-shake", m.reverb(.15))

m = Mix(2.8); t = T(.45)
m.add(glide(500 * 2 ** (1.6 * t / .45), .3 * smooth(t, 0, .1) * (1 - smooth(t, .35, .45))), 0, .5)
for s in (5, 8, 10, 12): m.add(bell(note(s), 1.2, 1.3), .4, .4, (s - 9) * .12)
save("star-burst", sparkle(m, .5, 2, 14, gain=.18).reverb(.35))

m = Mix(2.6)
for i in range(3): c = T(.09); m.add(noise(.09, lambda s: 420, .5) * env(c, .003, .025), .02 + .2 * i, .9)
t = T(.18); m.add(glide(260 + 700 * (t / .18) ** 2, env(t, .004, .09)), .66, .6)
for i, s in enumerate((5, 7, 8, 10, 13)): m.add(bell(note(s), .8), .74 + .09 * i, .42, -.4 + .2 * i)
save("gift-surprise", sparkle(m, 1.1, 2.1, 7, gain=.15).reverb(.25))

# --- the aurora ---
m = Mix(2.8)
for i, s in enumerate((0, 2, 3, 5)): m.add(pad(note(s, 329.63), 2.4 - .15 * i, .35), .12 * i, .4, -.5 + .33 * i)
save("aurora", sparkle(m, .3, 1.5, 6, gain=.14).reverb(.4))

# --- the princess: quick rising "hee-hee-hee" pips, a toy-like giggle ---
m = Mix(1.4)
for i, s in enumerate((3, 5, 4, 7, 8)):
    d = .115; t = T(d); f = note(s, 659.26) * (1 + .22 * np.exp(-t / .02) - .10 * t / d)
    m.add(glide(f, env(t, .008, .05) * (1 - smooth(t, .08, d)), ((1, 1), (2, .35), (3, .12))), .04 + .125 * i, .6, -.2 + .1 * i)
    m.add(noise(d, lambda x: 3500, .5) * env(t, .004, .02), .03 + .125 * i, .12)
m.add(bell(note(10), .6), .72, .3); m.add(bell(note(12), .6), .8, .3)
save("giggle", m.reverb(.2))

# --- Tabby ---
# a springy take-off, then paws in the snow at .46 s, when he lands (HOP_LANDS in reactions.ts)
m = Mix(1.1)
def spring(d, lo, hi, wobble):
    t = T(d); f = lo * (hi / lo) ** smooth(t, 0, d * .8) * (1 + .13 * np.exp(-t / .16) * np.sin(2 * np.pi * wobble * t))
    return glide(f, env(t, .006, d * .38) * (1 - smooth(t, d * .8, d)), ((1, 1), (2, .35), (3, .12)))
m.add(spring(.42, 165, 494, 19), .02, .8)
t = T(.22); m.add(np.sin(2 * np.pi * np.cumsum(75 + 110 * np.exp(-t / .025)) / SR) * env(t, .004, .055), .46, .7)
m.add(noise(.22, lambda x: 900, .8) * env(t, .005, .05), .46, .7)
m.add(spring(.2, 247, 330, 24), .5, .25)
save("hop", m.reverb(.08, .5), .42)

# one breath in and one out; it is quiet at both ends, so it loops without a seam
d = 2.6; t = T(d); o = np.zeros_like(t)
rate = 24 + 2.5 * (t < 1.2); phase = np.cumsum(rate) / SR
pulse = np.exp(-((phase % 1) / .16)) * (1 - np.exp(-((phase % 1) / .02)))
breath = smooth(t, 0, .25) * (1 - smooth(t, 1.0, 1.2)) * .8 + smooth(t, 1.3, 1.6) * (1 - smooth(t, 2.2, 2.6))
o = (noise(d, lambda s: 210, .5) + .55 * noise(d, lambda s: 620 if s < 1.2 else 480, .5)) * pulse * breath + noise(d, lambda s: 1500, .6) * breath * .02
save("purr", o, .6)

# --- more spells ---
m = Mix(4)
for i in range(7):  # one soft thump and shower of glass for every burst, in time with the picture
    at = .55 + i * .44; c = T(.3); pan = -.6 + .2 * ((i * 3) % 7)
    d = .42; u = T(d); m.add(noise(d, lambda s: 900 + 3200 * s, .35) * smooth(u, 0, .3) * (1 - smooth(u, .34, d)), at - .45, .16, pan)
    m.add(np.sin(2 * np.pi * np.cumsum(70 + 90 * np.exp(-c / .03)) / SR) * env(c, .004, .07), at, .5, pan)
    for j in range(6): m.add(bell(note(int(R.integers(5, 14))), .4, .8), at + .03 + .05 * j, .2, np.clip(pan + R.uniform(-.3, .3), -1, 1))
save("frozen-fireworks", m.reverb(.3))

m = Mix(4)
for i in range(4):
    d = .55; t = T(d); m.add(noise(d, lambda s: 700 + 900 * np.sin(np.pi * s / d), .5) * np.sin(np.pi * t / d) ** 2, .25 + .8 * i, .4, -.6 + .35 * i)
for i, s in enumerate((5, 8, 7, 10, 9, 12)):
    d = .16; t = T(d); m.add(glide(note(s) * (1 + .12 * np.sin(np.pi * t / d)), env(t, .01, .06), ((1, 1), (2, .15))), .5 + (i // 2) * .85 + (i % 2) * .16, .35, -.5 + .2 * i)
save("ice-bird", sparkle(m, .4, 3, 12, gain=.13).reverb(.35))

m = Mix(3.6)
for i, s in enumerate((0, 2, 3, 5, 7, 8, 10)): m.add(bell(note(s), .9, 1.5), .4 + .17 * i, .4, (-1) ** i * .4)
for s in (0, 3, 5): m.add(pad(note(s, 329.63), 2.6, .8), .5, .3)
for s in (8, 10, 13): m.add(bell(note(s), 1.5), 1.75, .3)
save("giant-snowflake", m.reverb(.35))

m = Mix(4.2)
def plop(at, s, gain, pan):
    d = .11; t = T(d); m.add(glide(note(s, 329.63) * (.7 + .8 * (t / d) ** 1.5), env(t, .004, .04)), at, gain, pan)
for i in range(14): plop(.05 + .12 * i, int(R.integers(2, 9)), .5, R.uniform(-.6, .6))
for i in range(12):
    at = 2.4 + i * .13 + R.uniform(0, .05); plop(at, int(R.integers(8, 13)), .3, R.uniform(-.7, .7)); m.add(bell(note(int(R.integers(7, 14))), .3, .5), at + .03, .16, R.uniform(-.7, .7))
save("ice-bubbles", m.reverb(.2))

# --- more princess surprises ---
def pluck(f, d=.5): t = T(d); return sum(np.sin(2 * np.pi * f * k * t) / k ** 1.5 * np.exp(-t * k / .13) for k in (1, 2, 3, 4)) * np.minimum(t / .003, 1)
m = Mix(2.4)
for i, s in enumerate((0, 2, 4, 5, 7, 9, 10)): m.add(pluck(note(s, 659.26)), .1 + .11 * i, .45, -.5 + .16 * i)
save("princess-flowers", sparkle(m, .9, 2, 7, gain=.13).reverb(.25))

m = Mix(2.8)
for i in range(6):
    d = .22; t = T(d); m.add(glide(note([0, 3, 5][i % 3], 329.63) * (1 + .7 * np.sin(np.pi * t / d * .5)), env(t, .006, .08), ((1, 1), (2, .3))), .05 + .33 * i, .5, (-1) ** i * .4)
for i in range(6): m.add(bell(note(8 + i), .4), 2.12 + .04 * i, .22, -.4 + .15 * i)
save("princess-juggle", m.reverb(.2))

m = Mix(2); c = T(.12)
m.add(noise(.12, lambda s: 1400, 1.0) * env(c, .001, .02), .02, 1.1); c = T(.2); m.add(np.sin(2 * np.pi * np.cumsum(110 + 260 * np.exp(-c / .02)) / SR) * env(c, .002, .05), .02, .6)
for i, s in enumerate((5, 7, 8, 10)): m.add(bell(note(s), .6), .1 + .09 * i, .36, -.3 + .2 * i)
for i in range(16): c = T(.03); m.add(noise(.03, lambda s: 5200, .4) * env(c, .002, .007), .35 + R.random() * 1.1, .35, R.uniform(-.7, .7))
save("princess-confetti", m.reverb(.2))

m = Mix(2.8)
for i in range(3):
    d = .9; t = T(d); m.add(glide(note(i * 2, 329.63) * 2 ** (.75 * smooth(t, 0, d)) * (1 + .006 * np.sin(2 * np.pi * 6 * t)), smooth(t, 0, .12) * (1 - smooth(t, .4, d)), ((1, 1), (2, .12))), .05 + .22 * i, .3, -.4 + .4 * i)
for i, s in enumerate((5, 7, 10)): m.add(bell(note(s), .9, .6), .8 + .22 * i, .26, -.3 + .3 * i)
save("princess-balloons", m.reverb(.35))

m = Mix(2.4)
for i in range(11): m.add(pluck(note(int(R.integers(3, 11))) , .25), .08 + .11 * i + R.uniform(0, .05), .36, R.uniform(-.6, .6))
for i in range(6): c = T(.05); m.add(noise(.05, lambda s: 2600, .3) * env(c, .001, .012), 1.05 + .13 * i, .5, R.uniform(-.5, .5))
save("princess-candy", m.reverb(.2))

m = Mix(2.9)  # a little tune of our own
for at, s, d in ((0, 5, .5), (.2, 7, .5), (.4, 8, .5), (.7, 7, .4), (.9, 5, .5), (1.2, 8, .5), (1.4, 9, .5), (1.6, 10, 1.1)):
    m.add(bell(note(s), d, .5), .05 + at, .42, -.15); m.add(pluck(note(s, 329.63), .5), .05 + at, .22, .2)
save("princess-music", m.reverb(.3))

# --- a tree ball bursts, and a new one grows in its place at .75 s (REGROW_AT in balls.ts) ---
m = Mix(2)
c = T(.16); m.add(np.sin(2 * np.pi * np.cumsum(140 + 420 * np.exp(-c / .018)) / SR) * env(c, .002, .04), .08, .75)
m.add(noise(.12, lambda x: 2600, 1.0) * env(T(.12), .001, .018), .08, .8)
for i in range(13): m.add(bell(note(int(R.integers(7, 16))), .3, 1.2), .1 + .04 * i + R.uniform(0, .03), .24 * (1 - i / 18), R.uniform(-.7, .7))
for i in range(12): c = T(.03); m.add(noise(.03, lambda x: 6200, .4) * env(c, .001, .006), .2 + R.random() * .6, .35, R.uniform(-.6, .6))
d = .4; t = T(d); m.add(glide(note(0, 329.63) * 2 ** (1.0 * smooth(t, 0, d)), smooth(t, 0, .08) * (1 - smooth(t, .28, d)), ((1, 1), (2, .2))), .78, .22)
for i, s in enumerate((8, 10)): m.add(bell(note(s), .6), 1.14 + .09 * i, .34, -.2 + .4 * i)
save("ball-pop", m.reverb(.2))

# --- the star's five points launch a rocket each, twice, in time with the picture ---
m = Mix(4)
for rnd in range(2):
    for i, s in enumerate((5, 7, 8, 9, 10)):
        at = .12 + rnd * 1.35 + i * .1; pan = (0, .6, .4, -.4, -.6)[i]; d = .46; t = T(d)
        m.add(glide(note(s, 329.63) * 2 ** (.9 * t / d), smooth(t, 0, .05) * (1 - smooth(t, .2, d)), ((1, 1), (2, .15))), at, .16, pan)
        c = T(.35); m.add(np.sin(2 * np.pi * np.cumsum(62 + 100 * np.exp(-c / .03)) / SR) * env(c, .003, .08), at + .5, .42, pan)
        c = T(.25); m.add(noise(.25, lambda x: 1800, .9) * env(c, .002, .05), at + .5, .3, pan)
        for j in range(5): m.add(bell(note(int(R.integers(6, 15))), .4), at + .53 + .06 * j, .18, np.clip(pan + R.uniform(-.3, .3), -1, 1))
for s in (5, 8, 10, 13): m.add(bell(note(s), 1.3), 2.45, .22)
save("star-fireworks", m.reverb(.3))
