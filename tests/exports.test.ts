import { describe, expect, it } from 'vitest'
import { toCsv } from '../src/lib/exports'
import { searchKey, teamHue } from '../src/lib/format'

describe('exports et format', () => {
  it('produit un CSV lisible par Excel et neutralise les formules', () => {
    expect(toCsv([['Nom', 'G'], ['Élodie "Lola"; X', 1], ['=1+1', 2]])).toBe(
      '\uFEFF"Nom";"G"\r\n"Élodie ""Lola""; X";"1"\r\n"\'=1+1";"2"',
    )
  })
  it('ignore accents et casse dans la recherche', () => {
    expect(searchKey('Élodie  EL-Amrani')).toBe('elodie el amrani')
  })
  it('donne une couleur différente à chaque équipe', () => {
    expect(new Set(Array.from({ length: 40 }, (_, i) => teamHue(i + 1))).size).toBe(40)
  })
})
