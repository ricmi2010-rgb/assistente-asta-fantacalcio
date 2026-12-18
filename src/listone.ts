import * as XLSX from 'xlsx';
import type { Player, Role } from './types';

export interface ImportResult { players: Player[]; usedQuotazioneAsFvm: boolean; skipped: number; }

export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’`]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

const key = (c: unknown) => String(c ?? '').toLowerCase().replace(/[\s.]/g, '');
const COLS = {
  id: ['id'], role: ['r', 'ruolo'], name: ['nome'], team: ['squadra'],
  qt: ['qta', 'quotazione', 'qtattuale'], fvm: ['fvm'],
};
const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

export function parseListone(rows: unknown[][]): ImportResult {
  const hi = rows.findIndex(r => {
    const ks = r.map(key);
    return ks.some(k => COLS.role.includes(k)) && ks.includes('nome');
  });
  if (hi < 0) throw new Error('Intestazioni non trovate: servono almeno le colonne Ruolo (o R) e Nome');
  const ks = rows[hi].map(key);
  const col = (names: string[]) => ks.findIndex(k => names.includes(k));
  const c = { id: col(COLS.id), role: col(COLS.role), name: col(COLS.name), team: col(COLS.team), qt: col(COLS.qt), fvm: col(COLS.fvm) };
  const usedQuotazioneAsFvm = c.fvm < 0;
  const players: Player[] = [];
  let skipped = 0;
  for (const r of rows.slice(hi + 1)) {
    if (!r || r.every(v => v === null || v === undefined || v === '')) continue;
    const name = String(r[c.name] ?? '').trim();
    const role = String(r[c.role] ?? '').trim().toUpperCase() as Role;
    if (!name || !['P', 'D', 'C', 'A'].includes(role)) { skipped++; continue; }
    const team = c.team >= 0 ? String(r[c.team] ?? '').trim() : '';
    const quotazione = c.qt >= 0 ? num(r[c.qt]) : 0;
    const fvm = usedQuotazioneAsFvm ? quotazione : num(r[c.fvm]);
    const rawId = c.id >= 0 ? String(r[c.id] ?? '').trim() : '';
    players.push({ id: rawId || normalize(`${name}|${team}`), name, team, role, quotazione, fvm });
  }
  return { players, usedQuotazioneAsFvm, skipped };
}

export async function readFile(file: File): Promise<unknown[][]> {
  const wb = file.name.toLowerCase().endsWith('.csv')
    ? XLSX.read(await file.text(), { type: 'string' })
    : XLSX.read(await file.arrayBuffer());
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 }) as unknown[][];
}
