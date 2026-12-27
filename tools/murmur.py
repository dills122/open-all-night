"""Pack assets/sound.bin: a few instruments, and people talking where you can't quite hear them.

  python tools/murmur.py OTHER_LEFT/assets

The voices are Kokoro's (Apache 2.0), borrowed from The Other Left. They're chopped up, overlapped and dulled until there aren't any words left, only talk.
The instruments are from VSCO 2 Community Edition (CC0).
"""
import sys, json, struct, subprocess, random
import numpy as np
from scipy.signal import butter, sosfilt, resample
FS = 24000; src = sys.argv[1]; random.seed(4)
def unpack(f): b = open(f, 'rb').read(); n = struct.unpack('<I', b[:4])[0]; return json.loads(b[4:4 + n]), b[4 + n:]
def dec(b): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-f', 'f32le', '-ac', '1', '-ar', str(FS), '-'], input=b, stdout=subprocess.PIPE, check=True).stdout, np.float32).copy()
def enc(x, rate='32k'): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ac', '1', '-ar', str(FS), '-i', '-', '-b:a', rate, '-map_metadata', '-1', '-f', 'mp3', '-'], input=x.astype(np.float32).tobytes(), stdout=subprocess.PIPE, check=True).stdout
def low(x, f, o=4): return sosfilt(butter(o, f / (FS / 2), output='sos'), x)
def rms(x): return float(np.sqrt(np.mean(x ** 2)))
vx, vb = unpack(f'{src}/voices.bin'); clips = []
for k, (o, l, d) in vx.items():
    if d < 1.6: continue
    x = dec(vb[o:o + l]); f = np.abs(np.fft.rfft(x[:FS * 2])); fr = np.fft.rfftfreq(min(len(x), FS * 2), 1 / FS); c = (f * fr)[(fr > 80) & (fr < 1000)].sum() / f[(fr > 80) & (fr < 1000)].sum(); clips.append((c, x / (rms(x) + 1e-6) * .1))
clips.sort(key=lambda q: q[0]); clips = [x for _, x in clips[:int(len(clips) * .8)]]; print(len(clips), 'clips')
def take(shift):  # a stretch of somebody talking, starting partway in, so it never begins a sentence
    x = random.choice(clips); a = int(random.random() * .35 * len(x)); x = x[a:a + int(FS * random.uniform(1.3, 3.4))]; x = resample(x, int(len(x) / shift)); e = min(len(x) // 3, 1900); w = np.ones(len(x)); w[:e] = np.linspace(0, 1, e) ** 2; w[-e:] = np.linspace(1, 0, e) ** 2; return x * w
def talk(sec, people, gap, cut):
    out = np.zeros(int(sec * FS))
    for p in range(people):
        shift = random.uniform(.84, 1.08); at = random.uniform(0, 2)
        while at < sec - 3.6:
            x = take(shift * random.uniform(.98, 1.02)) * random.uniform(.5, 1); i = int(at * FS); out[i:i + len(x)] += x; at += len(x) / FS + random.expovariate(1 / gap)
    return low(out, cut)
P = {'duo': [talk(30, 2, 1.7, 1050) for _ in range(2)], 'room': [talk(26, 9, .9, 1050) for _ in range(2)], 'radio': [talk(15, 1, .18, 1700)]}
bx, bb = unpack(f'{src}/band.bin'); idx, blob = {}, b''
for k in ['pn', 'gl', 'vcP', 'clS', 'fl', 'cb', 'vln', 'vla', 'vc']:
    idx[k] = []
    for key, o, l in bx[k]:
        if k == 'pn' and (key < 37 or key > 93): continue
        idx[k].append([key, len(blob), l]); blob += bb[o:o + l]
for k, L in P.items():
    idx[k] = []
    for i, x in enumerate(L): x = x / (np.sort(np.abs(x))[int(len(x) * .995)]) * .5; b = enc(np.clip(x, -.95, .95)); idx[k].append([i, len(blob), len(b)]); blob += b; print(k, i, round(rms(x), 3), len(b))
h = json.dumps(idx, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open('assets/sound.bin', 'wb').write(struct.pack('<I', len(h)) + h + blob); print(len(blob))
