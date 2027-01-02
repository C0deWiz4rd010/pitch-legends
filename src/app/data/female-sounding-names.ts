/**
 * Names the library files under the men and that read as a woman's all the same: to a German or an English ear (Andrea, Simone, Nicola), because both
 * sexes bear them (Taylor, Vivien), or because the library is plainly wrong (Saffo, Félicité, Salomè). Found by reading the eight lists name by name.
 * Nobody the game invents bears one of them; what the player types is his own business.
 *
 * Falba belongs here too and is still missing: a man of the golden matches bears it, so it has to be added together with the next deliberate renewal
 * of the golden hashes.
 */
export const FEMALE_SOUNDING_NAMES: ReadonlySet<string> = new Set(`
  Kay Laurence Marian Sky Tayler Taylor
  Aubrey Carroll Ira Loren Merle
  Abondance Aldonce Almine Amour Anaël Ange Angilbe Candide Félicité Gaud Jeannel Joanny Jocelyn Lorrain Mence Morgan Roselin Sidoine Valéry Vivien Élisée
  José+María
  Alceste Amabile Amore Andrea Ariele Cosma Daniele Dione Elita Erenia Eterie Felice Gabriele Gianmaria Ivone Michele Nicarete Nicea Nicola Prassede Raide
  Rosario Sabele Saffo Salomè Simone Taide Valtena Zena Zenaide
  Eden Jamie Lux Manu Marijn Revi
  Hilary
`.trim().split(/\s+/).map((name) => name.replace('+', ' ')));
