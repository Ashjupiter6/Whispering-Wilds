/** Lorc, Game Icons, CC BY 3.0. Full credit and sources in public/credits.txt. */
type Glyph = 'broadsword' | 'anvil' | 'potion-ball' | 'angel-wings' | 'skull-crossed-bones' | 'lotus' | 'bleeding-eye';

export function Insignia({ glyph }: { glyph: Glyph }) {
  return <span aria-hidden="true" className="insignia"
    style={{ maskImage: 'url(/insignia/' + glyph + '.svg)' }} />;
}
