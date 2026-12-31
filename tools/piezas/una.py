# Una pieza, dentro de Blender: blender -b -P una.py -- nombre
import importlib, os, sys, time, traceback
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, D); OUT = os.path.join(D, '..', '..', 'public', 'assets', 'models', 'piezas'); os.makedirs(OUT, exist_ok=True)
import esculpir as E, registro
for f in ('santuario', 'varios', 'bosque', 'cobaya'):
    if os.path.exists(os.path.join(D, f + '.py')): importlib.import_module(f)
n = sys.argv[-1]; t = time.time(); f, o = registro.PIEZAS[n]
try:
    if 'vista' in o: E.png(os.path.join(OUT, n + '.png'), f()); print('PIEZA', n, 'dibujo', round(time.time() - t), 's', flush=True); sys.exit(0)
    E.limpiar(); S = f(); ob = E.malla(S, o.get('paso'), o.get('tris'), o.get('floor'), o.get('top'), o.get('foco'), o.get('angulo', 1.35), o.get('tubo')); W, H = o['tex']; im, *g = E.cocer(S, ob, W, H, registro.TINTAS, **o.get('luz', {})); E.png(os.path.join(OUT, n + '.png'), im); v, c = E.guardar(os.path.join(OUT, n + '.bin'), *g); lo, hi = g[0].min(0), g[0].max(0); print('PIEZA', n, v, 'vértices', c, 'caras', 'de', lo.round(2).tolist(), 'a', hi.round(2).tolist(), round(time.time() - t), 's', flush=True)
except Exception: traceback.print_exc(); sys.exit(1)
