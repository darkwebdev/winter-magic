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
def voice(f0, formants, amp, tilt=1.15, top=9000):
    """Additive voice: harmonics of f0 weighted by moving (freq, bandwidth, gain) resonances."""
    ph = 2 * np.pi * np.cumsum(f0) / SR; o = np.zeros_like(f0)
    for k in range(1, int(top / f0.min()) + 1):
        fk = k * f0
        w = sum(g / (1 + ((fk - fc) / bw) ** 2) for fc, bw, g in formants)
        o += w * k ** -tilt * np.sin(k * ph) * (fk < top)
    return o * amp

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
HOP = .46  # when he lands, matching HOP_LANDS in reactions.ts
m = Mix(1.7)
t = T(.3); m.add(glide(210 + 330 * smooth(t, 0, .22) + 26 * np.sin(2 * np.pi * 21 * t), env(t, .01, .13), ((1, 1), (2, .3), (3, .1))), .08, .32)
t = T(.2); m.add(noise(.2, lambda s: 700, .8) * env(t, .006, .05), HOP, .8)
d = .72; t = T(d); u = t / d
f0 = np.interp(u, [0, .16, .4, .72, 1], [360, 500, 565, 470, 330]); f0 = np.convolve(np.pad(f0, 1500, "edge"), np.ones(3001) / 3001, "valid")
f0 *= 1 + .008 * np.sin(2 * np.pi * 6.5 * t) * smooth(u, .3, .6)
f1 = np.interp(u, [0, .12, .38, .7, 1], [280, 420, 980, 760, 380]); f2 = np.interp(u, [0, .12, .38, .7, 1], [1300, 2500, 1900, 1250, 850])
amp = np.interp(u, [0, .06, .14, .38, .7, 1], [0, .25, .7, 1, .6, 0])
v = voice(f0, ((f1, 130, 1.0), (f2, 190, .75), (np.full_like(t, 3300), 330, .3), (np.full_like(t, 260), 120, .35)), amp)
v += noise(d, lambda s: 2600, .6) * amp * .05 * np.abs(v).max()
m.add(v / np.abs(v).max(), HOP + .03, .85)
save("meow", m.reverb(.1, .6))

# one breath in and one out; it is quiet at both ends, so it loops without a seam
d = 2.6; t = T(d); o = np.zeros_like(t)
rate = 24 + 2.5 * (t < 1.2); phase = np.cumsum(rate) / SR
pulse = np.exp(-((phase % 1) / .16)) * (1 - np.exp(-((phase % 1) / .02)))
breath = smooth(t, 0, .25) * (1 - smooth(t, 1.0, 1.2)) * .8 + smooth(t, 1.3, 1.6) * (1 - smooth(t, 2.2, 2.6))
o = (noise(d, lambda s: 210, .5) + .55 * noise(d, lambda s: 620 if s < 1.2 else 480, .5)) * pulse * breath + noise(d, lambda s: 1500, .6) * breath * .02
save("purr", o, .6)
