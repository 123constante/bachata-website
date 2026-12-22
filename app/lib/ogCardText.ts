// The share card fonts (Inter) have no emoji glyphs and the server has no
// fallback font, so an emoji is drawn as an empty box. Drop it from card text.
// U+2190 keeps (c), (r) and the other low "pictographs" Inter can draw.
const EMOJI_PARTS =
  /\u{FE0E}|\u{FE0F}|\u{200D}|\u{20E3}|[\u{1F1E6}-\u{1F1FF}]|[\u{1F3FB}-\u{1F3FF}]|[\u{E0020}-\u{E007F}]/gu;
const PICTOGRAPH = /\p{Extended_Pictographic}/gu;

export function cardText(text: string): string {
  return text
    .replace(EMOJI_PARTS, "")
    .replace(PICTOGRAPH, (c) => (c.codePointAt(0)! < 0x2190 ? c : ""))
    .replace(/\s+/g, " ")
    .trim();
}
