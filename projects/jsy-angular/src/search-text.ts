/** Letters without accents and capitals, so "orleans" finds "Orléans". */
export function plainText(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

export function searchWords(query: string) {
  return plainText(query).split(/\s+/).filter(Boolean);
}

/** Finds rows that hold every word. The plain text of a row is made once, as long as the row stays. */
export function rowSearch<Row>(text: (row: Row) => string) {
  const known = new WeakMap<object, string>();
  const plain = (row: Row) => {
    if (typeof row !== "object" || !row) return plainText(text(row));
    let words = known.get(row);
    if (words === undefined) {
      words = plainText(text(row));
      known.set(row, words);
    }
    return words;
  };
  return (query: string) => {
    const words = searchWords(query);
    return words.length ? (row: Row) => words.every((word) => plain(row).includes(word)) : null;
  };
}
