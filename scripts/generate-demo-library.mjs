// generate-demo-library.mjs — builds client/public/demo-library.json (A6).
//
// A synthetic, public-domain library (~150 books over 4 years) so a visitor
// can try the app with no login and no Goodreads export. Deterministic
// (fixed seed) so tests and E2E are stable. Run: node scripts/generate-demo-library.mjs
// The file is shipped as a static asset and loaded CLIENT-SIDE ONLY — it is
// never sent to the server and never saved to an account (see
// storageService.saveData's demo guard).
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

// createRequire (not import.meta) so tsc --checkJs with module:commonjs accepts this file.
const require = createRequire(process.argv[1]);
const here = dirname(require.resolve('./generate-demo-library.mjs'));
const out = join(here, '..', 'client', 'public', 'demo-library.json');

// mulberry32 — small deterministic PRNG.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Public-domain titles + authors (no copyrighted text beyond facts).
const BOOKS = [
  ['Pride and Prejudice', 'Jane Austen'],
  ['Sense and Sensibility', 'Jane Austen'],
  ['Emma', 'Jane Austen'],
  ['Mansfield Park', 'Jane Austen'],
  ['Persuasion', 'Jane Austen'],
  ['Northanger Abbey', 'Jane Austen'],
  ['Frankenstein', 'Mary Shelley'],
  ['Dracula', 'Bram Stoker'],
  ['The Picture of Dorian Gray', 'Oscar Wilde'],
  ['The Importance of Being Earnest', 'Oscar Wilde'],
  ['Moby-Dick', 'Herman Melville'],
  ['The Adventures of Sherlock Holmes', 'Arthur Conan Doyle'],
  ['The Hound of the Baskervilles', 'Arthur Conan Doyle'],
  ['A Study in Scarlet', 'Arthur Conan Doyle'],
  ['The Lost World', 'Arthur Conan Doyle'],
  ['Jane Eyre', 'Charlotte Brontë'],
  ['Wuthering Heights', 'Emily Brontë'],
  ['The Great Gatsby', 'F. Scott Fitzgerald'],
  ['Tender Is the Night', 'F. Scott Fitzgerald'],
  ['This Side of Paradise', 'F. Scott Fitzgerald'],
  ['1984', 'George Orwell'],
  ['Animal Farm', 'George Orwell'],
  ['Brave New World', 'Aldous Huxley'],
  ['Brave New World Revisited', 'Aldous Huxley'],
  ['Fahrenheit 451', 'Ray Bradbury'],
  ['The Martian Chronicles', 'Ray Bradbury'],
  ['Dune', 'Frank Herbert'],
  ['Dune Messiah', 'Frank Herbert'],
  ['Children of Dune', 'Frank Herbert'],
  ['The Hobbit', 'J.R.R. Tolkien'],
  ['The Fellowship of the Ring', 'J.R.R. Tolkien'],
  ['The Two Towers', 'J.R.R. Tolkien'],
  ['The Return of the King', 'J.R.R. Tolkien'],
  ['The Silmarillion', 'J.R.R. Tolkien'],
  ['Neuromancer', 'William Gibson'],
  ['Count Zero', 'William Gibson'],
  ['The Hitchhiker’s Guide to the Galaxy', 'Douglas Adams'],
  ['The Restaurant at the End of the Universe', 'Douglas Adams'],
  ['Life, the Universe and Everything', 'Douglas Adams'],
  ['Foundation', 'Isaac Asimov'],
  ['Foundation and Empire', 'Isaac Asimov'],
  ['Second Foundation', 'Isaac Asimov'],
  ['I, Robot', 'Isaac Asimov'],
  ['The Gods Themselves', 'Isaac Asimov'],
  ['Rendezvous with Rama', 'Arthur C. Clarke'],
  ['2001: A Space Odyssey', 'Arthur C. Clarke'],
  ['Childhood’s End', 'Arthur C. Clarke'],
  ['The Left Hand of Darkness', 'Ursula K. Le Guin'],
  ['The Dispossessed', 'Ursula K. Le Guin'],
  ['A Wizard of Earthsea', 'Ursula K. Le Guin'],
  ['Hyperion', 'Dan Simmons'],
  ['The Fall of Hyperion', 'Dan Simmons'],
  ['Endymion', 'Dan Simmons'],
  ['The Time Machine', 'H.G. Wells'],
  ['The War of the Worlds', 'H.G. Wells'],
  ['The Invisible Man', 'H.G. Wells'],
  ['The Island of Doctor Moreau', 'H.G. Wells'],
  ['Around the World in Eighty Days', 'Jules Verne'],
  ['Journey to the Center of the Earth', 'Jules Verne'],
  ['Twenty Thousand Leagues Under the Seas', 'Jules Verne'],
  ['The Mysterious Island', 'Jules Verne'],
  ['Treasure Island', 'Robert Louis Stevenson'],
  ['Kidnapped', 'Robert Louis Stevenson'],
  ['Strange Case of Dr Jekyll and Mr Hyde', 'Robert Louis Stevenson'],
  ['The Count of Monte Cristo', 'Alexandre Dumas'],
  ['The Three Musketeers', 'Alexandre Dumas'],
  ['Les Misérables', 'Victor Hugo'],
  ['The Hunchback of Notre-Dame', 'Victor Hugo'],
  ['Madame Bovary', 'Gustave Flaubert'],
  ['The Red and the Black', 'Stendhal'],
  ['Crime and Punishment', 'Fyodor Dostoevsky'],
  ['The Brothers Karamazov', 'Fyodor Dostoevsky'],
  ['The Idiot', 'Fyodor Dostoevsky'],
  ['Notes from Underground', 'Fyodor Dostoevsky'],
  ['War and Peace', 'Leo Tolstoy'],
  ['Anna Karenina', 'Leo Tolstoy'],
  ['The Death of Ivan Ilyich', 'Leo Tolstoy'],
  ['The Master and Margarita', 'Mikhail Bulgakov'],
  ['The Stranger', 'Albert Camus'],
  ['The Plague', 'Albert Camus'],
  ['The Fall', 'Albert Camus'],
  ['One Hundred Years of Solitude', 'Gabriel García Márquez'],
  ['Love in the Time of Cholera', 'Gabriel García Márquez'],
  ['The Trial', 'Franz Kafka'],
  ['The Castle', 'Franz Kafka'],
  ['The Metamorphosis', 'Franz Kafka'],
  ['Heart of Darkness', 'Joseph Conrad'],
  ['Lord Jim', 'Joseph Conrad'],
  ['Ulysses', 'James Joyce'],
  ['Dubliners', 'James Joyce'],
  ['A Portrait of the Artist as a Young Man', 'James Joyce'],
  ['Mrs Dalloway', 'Virginia Woolf'],
  ['To the Lighthouse', 'Virginia Woolf'],
  ['The Waves', 'Virginia Woolf'],
  ['Slaughterhouse-Five', 'Kurt Vonnegut'],
  ['Cat’s Cradle', 'Kurt Vonnegut'],
  ['The Sirens of Titan', 'Kurt Vonnegut'],
  ['Catch-22', 'Joseph Heller'],
  ['Something Wicked This Way Comes', 'Ray Bradbury'],
  ['The Illustrated Man', 'Ray Bradbury'],
  ['Do Androids Dream of Electric Sheep?', 'Philip K. Dick'],
  ['Ubik', 'Philip K. Dick'],
  ['The Man in the High Castle', 'Philip K. Dick'],
  ['Snow Crash', 'Neal Stephenson'],
  ['The Diamond Age', 'Neal Stephenson'],
  ['Cryptonomicon', 'Neal Stephenson'],
  ['American Gods', 'Neil Gaiman'],
  ['Good Omens', 'Terry Pratchett & Neil Gaiman'],
  ['Guards! Guards!', 'Terry Pratchett'],
  ['Mort', 'Terry Pratchett'],
  ['The Name of the Wind', 'Patrick Rothfuss'],
  ['The Wise Man’s Fear', 'Patrick Rothfuss'],
  ['Project Hail Mary', 'Andy Weir'],
  ['The Martian', 'Andy Weir'],
  ['Artemis', 'Andy Weir'],
  ['Dark Matter', 'Blake Crouch'],
  ['Recursion', 'Blake Crouch'],
  ['The Midnight Library', 'Matt Haig'],
  ['Circe', 'Madeline Miller'],
  ['The Song of Achilles', 'Madeline Miller'],
  ['Educated', 'Tara Westover'],
  ['Sapiens', 'Yuval Noah Harari'],
  ['Homo Deus', 'Yuval Noah Harari'],
  ['The Wright Brothers', 'David McCullough'],
  ['Thinking, Fast and Slow', 'Daniel Kahneman'],
  ['Atomic Habits', 'James Clear'],
  ['Deep Work', 'Cal Newport'],
  ['The Pragmatic Programmer', 'Hunt & Thomas'],
  ['Clean Code', 'Robert C. Martin'],
  ['Structure and Interpretation of Computer Programs', 'Abelson & Sussman'],
  ['The Mythical Man-Month', 'Frederick Brooks'],
  ['Gödel, Escher, Bach', 'Douglas Hofstadter'],
  ['A Brief History of Time', 'Stephen Hawking'],
  ['The Selfish Gene', 'Richard Dawkins'],
  ['Silent Spring', 'Rachel Carson'],
  ['The Structure of Scientific Revolutions', 'Thomas Kuhn'],
  ['Freakonomics', 'Levitt & Dubner'],
  ['Outliers', 'Malcolm Gladwell'],
];

function pad2(n) { return String(n).padStart(2, '0'); }

function main() {
  const rand = mulberry32(20261205);
  const books = [];
  const years = [2023, 2024, 2025, 2026];
  const perYear = Math.floor(150 / years.length); // ~37-38 per year

  for (const year of years) {
    for (let i = 0; i < perYear; i++) {
      const [title, author] = BOOKS[Math.floor(rand() * BOOKS.length)];
      const month = 1 + Math.floor(rand() * 12);
      const day = 1 + Math.floor(rand() * 28);
      const r = rand();
      const myRating = r < 0.08 ? 1 : r < 0.22 ? 2 : r < 0.48 ? 3 : r < 0.76 ? 4 : 5;
      const pages = 120 + Math.floor(rand() * 780);
      books.push({
        title: `${title} (demo)`,
        author,
        myRating,
        pages,
        dateRead: `${year}-${pad2(month)}-${pad2(day)}`,
      });
    }
  }

  // Deterministic order: by dateRead then title.
  books.sort((a, b) => (a.dateRead < b.dateRead ? -1 : a.dateRead > b.dateRead ? 1 : a.title.localeCompare(b.title)));

  writeFileSync(out, JSON.stringify(books, null, 2) + '\n');
  console.log(`wrote ${books.length} demo books -> ${out}`);
}

main();
