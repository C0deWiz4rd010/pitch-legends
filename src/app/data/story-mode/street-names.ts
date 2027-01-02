/** Names for streets, by what lies around them. Proper names, the same in both languages. */
export const STREET_NAMES = {
  docks: ['Ankergasse', 'Kranweg', 'Lotsenstraße', 'Tranweg', 'Heringsgasse', 'Seilergang', 'Teerhof', 'Kalfaterweg', 'Am Speicher', 'Krabbengang', 'Netzgasse', 'Ballastkai', 'Zollstieg', 'Schwertfischweg', 'Bugstraße', 'Löschkai', 'Pollerweg', 'Stauergasse'],
  old: ['Salzstraße', 'Böttchergasse', 'Schiefe Gasse', 'Glockengang', 'Kupferstraße', 'Am Brunnen', 'Korngasse', 'Lange Nase', 'Töpfergang', 'Butterstraße', 'Hutmachergasse', 'Katzensprung', 'Nadelgasse', 'Enge Straße', 'Noch engere Straße', 'Laternengasse', 'Wagnergang', 'Pfeffergasse', 'Am Pranger', 'Zinngasse', 'Hinterm Dom'],
  blocks: ['Linienstraße', 'Ringstraße', 'Kohlenstraße', 'Weberstraße', 'Brandmeisterstraße', 'Ulmenstraße', 'Bäckerstraße', 'Postweg', 'Gaswerkstraße', 'Mühlenstraße', 'Turnerstraße', 'Ostring', 'Setzergasse', 'Schmiedestraße', 'Waschhausweg', 'Hofstraße', 'Markthallenstraße', 'Mörtelweg', 'Dachdeckerstraße', 'Uhrmacherstraße', 'Kesselstraße', 'Spulenweg', 'Winkelstraße', 'Pumpenweg'],
  rows: ['Amselweg', 'Ahornweg', 'Starenweg', 'Lerchenstieg', 'Drosselgang', 'Finkenweg', 'Zaunweg', 'Eschenweg', 'Am Knick', 'Holunderweg', 'Haselweg', 'Schlehenweg', 'Meisenstieg', 'Birkenweg', 'Spatzenweg', 'Quittenweg', 'Im Winkel', 'Regenweg'],
  tower: ['Aufzugstraße', 'Windecke', 'Betonweg', 'Achtzehnter Stock', 'Aussichtsweg', 'Parkdeckstraße', 'Am Müllplatz', 'Satellitenweg', 'Klingelweg', 'Fernblick'],
  gardens: ['Tomatenweg', 'Bohnenstieg', 'Radieschenpfad', 'Gießkannenweg', 'Kürbisallee', 'Gurkengang', 'Kompostweg', 'Spatenweg', 'Regentonnenweg', 'Zwergenpfad', 'Kohlweg', 'Rhabarberstieg'],
  villas: ['Lindenallee', 'Rosenhöhe', 'Am Hang', 'Fliederweg', 'Kastanienallee', 'Konsulweg', 'Reederstraße', 'Schöne Aussicht', 'Teestraße', 'Am Pavillon', 'Kiesweg', 'Portiersweg'],
  works: ['Nietenweg', 'Schichtstraße', 'Walzstraße', 'Gleisweg', 'Schlotstraße', 'Am Stellwerk', 'Hammerweg', 'Kolbenstraße', 'Stanzerweg', 'Werkstor 3', 'Am Gasometer', 'Ladestraße'],
} as const;

export type StreetTheme = keyof typeof STREET_NAMES;
