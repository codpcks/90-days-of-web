// The answers of the practice server. An exported project gets them as JSON files.
const table = (keys, rows) => rows.map(r => Object.fromEntries(keys.map((k, i) => [k, r[i]])));
export default {
  products: table(['id', 'name', 'price', 'category', 'inStock'], [[1, 'Blue mug', 12, 'kitchen', true], [2, 'Oak board', 24, 'kitchen', true], [3, 'Wool blanket', 48, 'home', false], [4, 'Green mug', 10, 'kitchen', true], [5, 'Desk lamp', 35, 'home', true], [6, 'Notebook', 6, 'office', true]]),
  users: table(['id', 'name', 'city'], [[1, 'Mina', 'Busan'], [2, 'Leo', 'Lisbon'], [3, 'Ana', 'Oakville'], [4, 'Ben', 'Leeds'], [5, 'Cleo', 'Athens']]),
  quotes: table(['id', 'text', 'author'], [[1, 'Practice a little every day.', 'Anonymous'], [2, 'Try it and see.', 'Anonymous']]),
  empty: []
};
