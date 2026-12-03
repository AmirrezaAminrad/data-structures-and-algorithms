# 09 · Huffman Compressor

A CLI tool that compresses and decompresses **arbitrary files** with Huffman
coding using **canonical codes**, verified bit-for-bit against SHA-256 in the
tests — and a short derivation of why it works.

## Usage

```bash
huffman compress   <input> <output>      # build target "huffman" (see below)
huffman decompress <input> <output>
```

`compress` prints the ratio; `decompress` restores the original byte-for-byte
(byte-compared in the test suite). Library form: `huff::compress(const Bytes&)
-> Bytes` and `huff::decompress(const Bytes&) -> Bytes` (header-only, `src/huffman.hpp`).

## How to run the tests

```bash
cmake -S .. -B ../build -G Ninja && cmake --build ../build
ctest --test-dir ../build -R "RoundTrip|Compression|Canonical|Corruption|CLI"   # 21 tests, incl. a CLI round-trip
```

## The file format

```
bytes 0-3    magic "DHUF"
byte  4      mode: 0 = stored raw, 1 = Huffman-coded
bytes 5-12   original length (uint64 little-endian)
bytes 13-    payload
```

Huffman payload = **256 code-length bytes** (one per byte value, 0 = absent)
+ the bitstream. "Stored" mode is chosen automatically whenever the Huffman
blob would not be smaller than the original — tiny or incompressible inputs
only pay the 13-byte header, never a silent balloon.

## Why canonical codes

The naive scheme must ship the tree (or a symbol→code table, up to ~1 KB).
Canonical Huffman ships only the **code lengths** and both sides rebuild
identical codes deterministically: symbols sorted by (length, value) get
consecutively increasing binary numbers, shifting left one bit on every
length increase:

```
length 3: a=000  b=001  c=010      (consecutive)
length 4: d=0110                   ((010 + 1) << 1)
```

Prefix-freedom is structural: each new code is strictly greater than the
last code of the previous length, so no code can be a prefix of another —
the tests verify prefix-freedom directly, plus Kraft saturation
(Σ 2^(−len) = 1, the signature of an optimal prefix code).

## Complexity derivation (short version)

Building the tree: 256 symbols → at most 255 heap merges, each O(log 256) —
O(k log k) for k distinct symbols, i.e. constant-bounded here. Encoding:
O(n) with 1 table lookup per byte. Decoding: O(total bits) — canonical codes
within a length are consecutive integers, so decoding is arithmetic
(`value − first_code[length]` indexes a symbol table), not tree-walking.

**Why it compresses:** each byte b gets a code of length ≈ −log₂(p(b)) —
Huffman's greedy merge is exactly optimal for this (total bits ∈
[H, H+1) where H is the Shannon entropy). English text has ~4.5–5 bits/byte
of byte-level entropy, hence ~35–45% savings.

## Measured results

| file | original | compressed | ratio | saved |
|---|---|---|---|---|
| `samples/sample_text.md` (real prose, 7.3 KB) | 7 294 B | 4 860 B | 0.666 | 33.4% |
| `samples/sample_code.py` (Python source, 7.3 KB) | 7 250 B | 4 334 B | 0.598 | 40.2% |
| 20 KB synthetic English-ish (90% 'e') | 20 000 B | < 10 000 B | < 0.5 | > 50% |
| 2 KB random binary | 2 048 B | 2 061 B | stored mode | −(header) |

Python source compresses better than prose (very skewed byte distribution:
indentation, underscores, parens). Random binary correctly falls back to
stored mode — the tests assert exactly that.

## What the tests verify

- **bit-for-bit round-trip (SHA-256)** on: empty file, single byte,
  all-same bytes, two symbols, all 256 byte values, random binary from 1 B
  to 64 KB, skewed distributions, and every bundled sample file;
- **canonical-code properties**: prefix-freedom, determinism
  (lengths → identical codes every time), Kraft equality, single-symbol
  files get the explicit 1-bit code `0`, frequent symbols get shorter codes;
- **stored-mode fallback** for incompressible input (exactly header + raw);
- **corruption handling**: bad magic and truncated streams raise `ValueError`;
- **CLI**: a subprocess compress→decompress round-trip restores the sample
  byte-for-bit and prints a percentage.

## Assumptions

- Byte-oriented (binary-safe, works on any file); no sliding window — this
  is a *global* static Huffman code, so it cannot match DEFLATE on large
  mixed files (no LZ77 stage). That's the honest scope of "Huffman coding".
- The 256-byte code-length header dominates on files < ~300 bytes; stored
  mode covers those (documented, tested).
- 64-bit length field caps files at 2⁶⁴−1 bytes.
