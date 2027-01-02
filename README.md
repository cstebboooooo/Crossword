# Crossword

A crossword for two people to solve together. `api/cells.js` stores the letters in Redis.

- `index.html`, `style.css`, `app.js`: the page, its look, and the solving behavior.
- `puzzles.js`: full crosswords by Alex Boisvert from the [Crossword Nexus blog](https://crosswordnexus.com/blog/),
  reused under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Keep the credit with each puzzle.
- `themed.js`: the original themed word grids.
- `vercel.json`: copies the page's files into `public/` for Vercel. A new page file must be added to its `buildCommand`.
