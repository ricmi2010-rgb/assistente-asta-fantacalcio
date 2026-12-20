import { describe, it, expect } from 'vitest';
import { search } from '../src/search';
import { pl, team, state } from './fixtures';

const players = [
  pl('1', 'C', 50, 'Koné', 'Roma'), pl('2', 'A', 300, 'Lautaro Martinez', 'Inter'),
  pl('3', 'P', 40, 'Martinez J.', 'Inter'), pl('4', 'D', 10, 'Sebastiano Bas', 'Lecce'),
  pl('5', 'D', 90, 'Bastoni', 'Inter'), pl('6', 'C', 99, 'Basic', 'Lazio'),
];
const s = (log: any[] = []) => state({ players, teams: [team('me', { isMe: true })], log });

describe('search', () => {
  it('ignores accents and apostrophes', () => {
    expect(search('kon', s())[0].name).toBe('Koné');
    expect(search("kone'", s())[0].name).toBe('Koné');
  });
  it('returns homonyms with their teams', () => {
    const r = search('martinez', s());
    expect(r.map(p => p.id).sort()).toEqual(['2', '3']);
  });
  it('word-start beats substring', () => {
    const r = search('bas', s()).map(p => p.name);
    expect(r.indexOf('Bastoni')).toBeLessThan(r.indexOf('Sebastiano Bas') === -1 ? 99 : r.indexOf('Sebastiano Bas') + 1);
    expect(r[0]).toBe('Basic'); // stesso inizio, fvm più alto
    expect(r[1]).toBe('Bastoni');
  });
  it('taken players go after available ones', () => {
    const r = search('bas', s([{ seq: 1, playerId: '6', teamId: 'me', price: 5 }])).map(p => p.name);
    expect(r[r.length - 1]).toBe('Basic');
  });
  it('needs at least 2 characters', () => {
    expect(search('b', s())).toEqual([]);
  });
  it('limits results', () => {
    expect(search('a', s())).toEqual([]);
    expect(search('in', s(), 2)).toHaveLength(2);
  });
});
