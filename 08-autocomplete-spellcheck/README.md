# 08 · Autocomplete & Spell-Checker

**Trie-based prefix autocomplete** with top-k-by-frequency suggestions, plus
**Levenshtein "did you mean"** corrections, running over the **10,000 most
common English words** (Google Books frequency list). The logic is C++
(`src/autocomplete.hpp`) with a command-line front end.

> The interactive page moved to the course webapp ([`webapp/`](../webapp/),
> chapter 09), which runs a TypeScript port in the browser over this same
> `data/` file, so no server is needed.

## Files

| File | Purpose |
|---|---|
| `src/autocomplete.hpp` | `Trie`, `Dictionary`, `autocomplete`, `levenshtein_bounded`, `suggest` |
| `apps/autocomplete_cli.cpp` | `autocomplete_cli`: lookups from the terminal |
| `data/google-10000-english-usa.txt` | Frequency-ordered word list (10,000 lines, 9,989 unique words) |
| `tests/test_autocomplete.cpp` | GoogleTest suite over the real word list |

## How to run

```bash
cmake -S .. -B ../build -G Ninja && cmake --build ../build
../build/08-autocomplete-spellcheck/autocomplete_cli hel wrold teh recieve
ctest --test-dir ../build -R "WordList|Trie|Autocomplete|Levenshtein|Suggest"   # 12 tests
```

Type `hel` → help, held, helpful…; `wrold` → *did you mean would, world, old*;
`teh` → *the, to, be*; `recieve` → *receive, believe, recipe*. (With MinGW on Windows, the toolchain's runtime DLL
directory must be on PATH when launching the executables.)

## The algorithms and their complexity

**Trie** (children as an ordered `std::map` per node keyed by UTF-8 byte,
terminal nodes carry a frequency `rank`):

| Operation | Time | Notes |
|---|---|---|
| insert | O(L) | L = word length; one map step per byte |
| exact lookup | O(L) | |
| prefix node | O(\|prefix\|) | |
| collect subtree words | O(subtree) | DFS; well under a millisecond for typical prefixes |
| top-k suggestions | O(matches log matches) | collect + sort by rank; a bounded heap would give O(matches · log k) — sub-millisecond either way at this scale |

**Spell-check** — bounded Levenshtein with two prunes, which is what makes a
10k-word scan take ~2 ms instead of ~200 ms:

1. *length filter*: `|len(a) − len(b)| > maxD` ⇒ skip before any DP;
2. *early abandon*: stop the DP the moment a whole row's minimum exceeds
   `maxD` — the final distance can never decrease again (every future cell
   is ≥ its row minimum's successor), so the answer is `maxD + 1`.

The DP itself is the standard O(m·n) recurrence with a rolling row.

**Ranking decision (worth being honest about).** Corrections are ranked by
*frequency, tie-broken by distance* — the reverse of the textbook
"(distance, frequency)". The empirical reason: "teh" is 2 edits from "the"
(the #1 word) but 1 edit from tech/tel/ten; distance-first ranking buries
the intended word behind rare neighbors. Over a common-words list, the most
frequent near-miss is almost always what the typist meant — distance stays
as a hard filter (≤ 2 edits), frequency as the ranker. Verified by test:
teh→the, wrold→world, recieve→receive all surface.

## What the tests verify

The GoogleTest suite runs against the real 10,000-word list with brute-force
references computed independently from the same file:

- trie contents == deduplicated word list (the Google list has 11 duplicate
  entries; `Dictionary::from_text` keeps the first, i.e. more frequent,
  occurrence); autocomplete top-k == brute-force filter+sort for 8 prefixes;
- bounded Levenshtein matches an independent full-DP reference on known pairs
  (including UTF-8 `héllo`) and 200 random pairs, with the clamp behaviour
  (`> max_d` ⇒ `max_d + 1`);
- `suggest`: exact→`correct` (case-insensitive), non-word prefix→`prefix` with
  matching completions, the three classic misspellings surface their intended
  fix, corrections sorted by (rank, dist), gibberish gets nothing;
- the word file is bundled, 10,000 lines and frequency-ordered
  (`the of and to a in`).

## Assumptions

- Case-insensitive for ASCII (queries lowercased; the list is lowercase).
  Distances count Unicode code points; the trie itself is byte-keyed.
- No transposition weighting — "teh"→"the" costs 2 Levenshtein edits; the
  frequency-first ranking recovers it anyway (Damerau-Levenshtein would make
  it distance 1; out of scope and stated plainly).
- maxDistance = 2: beyond that, corrections get noisy for short queries and
  the length filter stops paying off.
