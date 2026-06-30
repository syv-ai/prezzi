# Section family

Chapter breaks between major parts of a deck. A large accent marker (letter or number) sits centered above a display title and an optional subtitle. Page-number footer is present.

| Variant | Marker | Use when |
|---|---|---|
| [`section-letter`](letter.md) | A letter or supplied string (you write the marker) | Anywhere between major sections, especially A / B / C chapter schemes |
| [`section-numbered`](numbered.md) | A numeric `index` you supply, auto-zero-padded to two digits | Numbered chapter schemes (1 → "01") |

Both variants render identically apart from the marker format. Pick `section-numbered` when you want the layout to handle zero-padding for you.
