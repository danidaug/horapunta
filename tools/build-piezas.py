# Esculpe las piezas de los mapas (estatuas, vértebras, capullos, trono…) y las deja listas para el juego en public/assets/models/piezas.
#   python tools/build-piezas.py [nombres…]          (necesita Blender y opencv-python; si no está en su sitio de siempre, BLENDER=ruta)
# Cada pieza se define en tools/piezas/*.py. Se hacen varias a la vez, cada una en su Blender.
import glob, os, subprocess, sys
import cv2
from concurrent.futures import ThreadPoolExecutor
D = os.path.dirname(os.path.abspath(__file__)); B = os.environ.get('BLENDER') or sorted(glob.glob('C:/Program Files/Blender Foundation/Blender */blender.exe') or ['blender'])[-1]; sys.path.insert(0, os.path.join(D, 'piezas'))
import re
TODAS = [n for f in ('santuario', 'varios', 'bosque', 'cobaya') if os.path.exists(os.path.join(D, 'piezas', f + '.py')) for n in re.findall(r'^@pieza\([^\n]*\)\ndef (\w+)', open(os.path.join(D, 'piezas', f + '.py'), encoding='utf-8').read(), re.M)]
def one(n):
    r = subprocess.run([B, '-b', '--factory-startup', '-noaudio', '-P', os.path.join(D, 'piezas', 'una.py'), '--', n], capture_output=True, text=True, encoding='utf-8', errors='replace'); l = [x for x in r.stdout.splitlines() if x.startswith('PIEZA')]; f = os.path.join(D, '..', 'public', 'assets', 'models', 'piezas', n)
    if l: cv2.imwrite(f + '.webp', cv2.imread(f + '.png'), [cv2.IMWRITE_WEBP_QUALITY, 90]); os.remove(f + '.png')
    return l[0] if l else n + ' FALLA\n' + r.stdout[-600:] + r.stderr[-2500:]
if __name__ == '__main__':
    L = sys.argv[1:] or TODAS; bad = [n for n in L if n not in TODAS]
    if bad: sys.exit('No existe: ' + ', '.join(bad) + '. Hay: ' + ', '.join(TODAS))
    with ThreadPoolExecutor(int(os.environ.get('A_LA_VEZ', 6))) as X:
        for r in X.map(one, L): print(r, flush=True)
