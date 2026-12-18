import { describe, it, expect } from 'vitest';
import { parseRosterText } from '../src/paste';
import { pl, team, state } from './fixtures';

const s = state({ players: [pl('1', 'D', 90, 'Bastoni', 'Inter'), pl('2', 'C', 50, 'Koné', 'Roma'), pl('3', 'A', 300, 'Lautaro Martinez', 'Inter')], teams: [team('me', { isMe: true })] });

describe('parseRosterText', () => {
  it('matches "Nome;prezzo", tabs and trailing numbers', () => {
    const r = parseRosterText('Bastoni;40\nKone\t12\nLautaro Martinez 101\n\n', s);
    expect(r.matched).toEqual([
      { playerId: '1', price: 40, line: 'Bastoni;40' },
      { playerId: '2', price: 12, line: 'Kone\t12' },
      { playerId: '3', price: 101, line: 'Lautaro Martinez 101' },
    ]);
    expect(r.unmatched).toEqual([]);
  });
  it('reports unknown names and lines without price', () => {
    const r = parseRosterText('Pippo;3\nBastoni', s);
    expect(r.matched).toEqual([]);
    expect(r.unmatched).toEqual(['Pippo;3', 'Bastoni']);
  });
});

describe('parseRosterText homonyms', () => {
  const s2 = state({ players: [pl('a', 'A', 300, 'Martinez L.', 'Inter'), pl('p', 'P', 40, 'Martinez J.', 'Inter'), pl('x', 'C', 30, 'Pellegrini', 'Roma'), pl('y', 'D', 20, 'Pellegrini', 'Lazio')], teams: [] });
  it('ambiguous names are not guessed', () => {
    const r = parseRosterText('Martinez;30\nPellegrini;12', s2);
    expect(r.matched).toEqual([]);
    expect(r.unmatched).toEqual(['Martinez;30 (ambiguo: Martinez L. Inter A, Martinez J. Inter P)', 'Pellegrini;12 (ambiguo: Pellegrini Roma C, Pellegrini Lazio D)']);
  });
  it('a team hint in parentheses disambiguates', () => {
    const r = parseRosterText('Pellegrini (Lazio);12', s2);
    expect(r.matched).toEqual([{ playerId: 'y', price: 12, line: 'Pellegrini (Lazio);12' }]);
  });
});
