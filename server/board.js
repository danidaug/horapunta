// Clasificación histórica: se guarda en data/leaderboard.json y sobrevive a los reinicios.
import fs from 'node:fs'; import path from 'node:path';
export class Board {
  constructor(file) { this.file = file; this.rows = new Map(); try { for (const r of JSON.parse(fs.readFileSync(file, 'utf8'))) this.rows.set(r.name.toLowerCase(), r); } catch (e) { if (e.code !== 'ENOENT') { console.error('Clasificación ilegible, se guarda una copia:', e.message); try { fs.copyFileSync(file, file + '.bak'); } catch { } } } }
  record(rank) {
    let n = 0; for (const p of rank) { if (p.bot || (!p.k && !p.d)) continue; const key = p.name.toLowerCase(), r = this.rows.get(key) || { name: p.name, wins: 0, kills: 0, deaths: 0, rounds: 0, best: 0 }; r.name = p.name; r.char = p.char; r.wins += p.win ? 1 : 0; r.kills += p.k; r.deaths += p.d; r.rounds++; r.best = Math.max(r.best, p.k); this.rows.set(key, r); n++; }
    if (n) try { fs.mkdirSync(path.dirname(this.file), { recursive: true }); fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.top(500), null, 1)); fs.renameSync(this.file + '.tmp', this.file); } catch (e) { console.error('No se pudo guardar la clasificación:', e.message); }
  }
  top(n = 10) { return [...this.rows.values()].sort((a, b) => b.wins - a.wins || b.kills - a.kills || a.deaths - b.deaths).slice(0, n); }
}
