// Line endings at the file boundary. Slidev's parser hands out slide text with LF only, so
// visual edits run on LF text: a deck file is converted to LF where it is read and back to its
// own line ending where it is written. A file with both endings is written with the one it
// has more of.

export type LineEnding = '\n' | '\r\n'

/** The line ending most of the text's lines end with; LF on a tie or with no line breaks. */
export function lineEnding(text: string): LineEnding {
  const crlf = text.match(/\r\n/g)?.length ?? 0
  const lf = (text.match(/\n/g)?.length ?? 0) - crlf
  return crlf > lf ? '\r\n' : '\n'
}

export const toLF = (text: string): string => text.replace(/\r\n/g, '\n')

/** LF text with every line break written as `ending`. */
export const withLineEnding = (text: string, ending: LineEnding): string =>
  ending === '\n' ? text : text.replace(/\n/g, '\r\n')
