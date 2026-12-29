# Sonidos hechos por código para las piscinas y el bosque: dos ambientes que se repiten sin corte, pisadas en el agua y roce de hojas.
#   python tools/build-ambientes.py          (necesita numpy y ffmpeg). Los guarda en public/assets/sfx y los apunta en manifest.json
import json, os, subprocess, wave
import numpy as np
SR = 22050; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets', 'sfx'); R = np.random.default_rng(4711); sin, pi = np.sin, np.pi

def banda(n, lo, hi, caida=0): # ruido entre dos frecuencias. Se hace dando la vuelta: el final casa con el principio
    f = np.fft.rfftfreq(n, 1 / SR); m = 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4) * np.maximum(f, 20) ** -caida; x = np.fft.irfft(np.fft.rfft(R.normal(size=n)) * m, n); return x / np.abs(x).max()
def lento(n, k): x = np.zeros(n); t = np.arange(n) / n * 2 * pi; [x.__iadd__(sin(t * (i + 1) + R.uniform(0, 7)) / (i + 1) ** .5) for i in range(k)]; return .5 + .5 * x / np.abs(x).max() # vaivén que también cierra
def sala(x, seg, brillo, k): # reverberación circular
    n = len(x); t = np.arange(n) / SR; h = R.normal(size=n) * np.exp(-t * 6.9 / seg); h = np.fft.irfft(np.fft.rfft(h) / (1 + (np.fft.rfftfreq(n, 1 / SR) / brillo) ** 2), n); w = np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(h), n); return x + w / (np.abs(w).max() + 1e-9) * np.abs(x).max() * k
def pon(x, y, t): i = (int(t * SR) + np.arange(len(y))) % len(x); np.add.at(x, i, y)
def guarda(n, x, pico): x = x / np.abs(x).max() * pico; f = os.path.join(D, n + '.wav'); w = wave.open(f, 'wb'); w.setparams((1, 2, SR, 0, 'NONE', '')); w.writeframes((x * 32767).astype('<i2').tobytes()); w.close(); return f
def mp3(n, x, pico): f = guarda(n, x, pico); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f, '-b:a', '80k', f[:-4] + '.mp3'], check=True); os.remove(f); return n + '.mp3'

def gota(f, d): t = np.arange(int(d * SR)) / SR; return sin(2 * pi * (f * t + f * 1.9 * t * t)) * np.exp(-t * 6 / d) * np.minimum(1, t * 900)
def piscina(seg=20):
    n = seg * SR; x = np.zeros(n)
    for _ in range(24): pon(x, gota(R.uniform(620, 1700), R.uniform(.05, .13)) * R.uniform(.15, 1) ** 1.5, R.uniform(0, seg))
    x = sala(x, 2.6, 2600, .9); t = np.arange(n) / SR; zumbido = sum(sin(2 * pi * f * t) * a for f, a in ((50, .5), (100, .32), (150, .12), (200.05, .08))) * (.75 + .25 * lento(n, 3)); return x * .5 + banda(n, 30, 130, .5) * .34 + zumbido * .07 + banda(n, 260, 900, .3) * .16 * lento(n, 9) ** 2.4 + banda(n, 1500, 4200) * .018
def buho(f0): # uh… uhu-uh
    s = np.zeros(int(2.6 * SR))
    for t0, d, a in ((0, .42, .8), (.8, .16, .55), (1.05, .16, .6), (1.3, .62, 1)): t = np.arange(int(d * SR)) / SR; f = f0 * (1 + .05 * sin(pi * t / d)); y = (sin(2 * pi * np.cumsum(f) / SR) + .18 * sin(4 * pi * np.cumsum(f) / SR)) * sin(pi * t / d) ** .6 * a; i = int(t0 * SR); s[i:i + len(y)] += y
    return s
def bosque(seg=24):
    n = seg * SR; x = np.zeros(n); pon(x, buho(355) * .5, 5.2); pon(x, buho(318) * .24, 16.8); [pon(x, banda(int(.03 * SR), 700, 3500) * np.exp(-np.arange(int(.03 * SR)) / SR * 160) * R.uniform(.1, .3), t0 + k * R.uniform(.05, .12)) for t0 in (10.4, 21.7) for k in range(3)]; x = sala(x, 1.7, 1500, .8)
    for _ in range(620): d = int(R.uniform(.004, .014) * SR); pon(x, banda(d, 900, R.uniform(2600, 7000)) * np.exp(-np.arange(d) / d * 5) * R.uniform(.02, .16) ** 1.2, R.uniform(0, seg))
    return x * .62 + banda(n, 1400, 7000, .25) * .11 * (.7 + .3 * lento(n, 5)) + banda(n, 120, 620, .5) * .34 * lento(n, 7) ** 1.6 + banda(n, 30, 110, .4) * .1
def chapoteo(i):
    n = int(R.uniform(.34, .46) * SR); t = np.arange(n) / SR; x = banda(n, 350, 2600) * np.exp(-t * 13) * np.minimum(1, t * 260) + banda(n, 1800, 6500) * .4 * np.exp(-((t - .09) / .05) ** 2)
    for _ in range(7): y = gota(R.uniform(420, 1300), R.uniform(.03, .08)) * R.uniform(.12, .4); k = int(R.uniform(.04, .24) * SR); x[k:k + len(y)] += y[:max(0, n - k)]
    return x * np.minimum(1, (n - np.arange(n)) / 900)
def hojas(i):
    n = int(R.uniform(.24, .34) * SR); t = np.arange(n) / SR; g = np.zeros(n)
    for _ in range(26): k = int(R.uniform(0, .8) * n); g[k:] += np.exp(-(np.arange(n - k)) / SR * R.uniform(70, 190)) * R.uniform(.2, 1)
    return banda(n, 1700, 8200) * g * sin(pi * np.minimum(1, t / t[-1])) ** .5
if __name__ == '__main__':
    p = os.path.join(D, 'manifest.json'); M = json.load(open(p, encoding='utf-8')); guarda('piscina', piscina(), .5); guarda('bosque', bosque(), .5); M['piscina'] = ['piscina.wav']; M['bosque'] = ['bosque.wav']; M['chapoteo'] = [mp3(f'chapoteo{i}', chapoteo(i), .8) for i in range(1, 5)]; M['hojas'] = [mp3(f'hojas{i}', hojas(i), .7) for i in range(1, 4)]
    open(p, 'w', encoding='utf-8', newline='\n').write(json.dumps(M, separators=(',', ':'), ensure_ascii=False)); print({k: M[k] for k in ('piscina', 'bosque', 'chapoteo', 'hojas')})
