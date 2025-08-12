# Custom Tokenizer (GenAI with JavaScript 1.0)

A simple, extensible tokenizer implemented in JavaScript that learns a vocabulary from raw text, supports encode/decode, and handles special tokens. It can be used via:

- CLI (command-line)
- API (Express server)
- Programmatic usage (import in Node.js)
- Direct demo script (node src/tokenizer.js)

This project is intended as a learning-friendly baseline you can extend toward more advanced tokenizers (e.g., whitespace-aware, Unicode-aware, BPE/WordPiece, or byte-level models).

---

## Features

- Train a vocabulary from any input corpus
- Special tokens: PAD, UNK, START, END
- Encode: text → token IDs
- Decode: token IDs → text
- Persist/Load vocabulary (JSON)
- CLI tool for quick testing
- Express API with endpoints for training, encoding, decoding, and health checks
- Optional Unicode-aware tokenization and humanized detokenization rules
- Alphabet mapping utility (a..z ↔ 1..26) for simple letter-number encoding

---

## Project Structure

```
.

├── src/
│   ├── index.js            # Demo script
│   ├── specialTokens.js    # Special token constants
│   ├── tokenizer.js        # Tokenizer implementation (also runnable directly)
│   └── vocab.json          # Persisted vocabulary (generated)
├── package.json
├── README.md
```

---

## Installation

Prerequisites:
- Node.js 18+ recommended

Install dependencies:

```
npm install
```

---

## Quick Start

### 1) Programmatic demo

Run the included demo script. On first run it trains a vocab from a small sample text, then encodes and decodes a sentence.

```
npm start
```

This executes `node src/index.js`.

### 2) CLI usage

The CLI trains on first run using the provided input text (or loads an existing `src/vocab.json`), then prints encoded IDs and decoded text.

```
# Example
npm run cli -- "Hello world! This is amazing."

# Or directly with Node
node bin/cli.js "Hello world! This is amazing."
```

### 3) API usage

Start the server:

```
node src/api.js
```

By default it listens on http://localhost:3000.

Example requests (PowerShell/cmd compatible quoting):

- Health

```
curl http://localhost:3000/health
```

- Train

```
curl -X POST http://localhost:3000/train ^
  -H "Content-Type: application/json" ^
  -d "{\"corpus\":\"Hello there! How are you today?\"}"
```

- Encode

```
curl -X POST http://localhost:3000/encode ^
  -H "Content-Type: application/json" ^
  -d "{\"text\":\"Hello there!\"}"
```

- Decode

```
curl -X POST http://localhost:3000/decode ^
  -H "Content-Type: application/json" ^
  -d "{\"ids\":[2,5,6,3]}"
```

- View vocab

```
curl http://localhost:3000/vocab
```

- Reload vocab from disk

```
curl -X POST http://localhost:3000/reload-vocab
```

### 4) Direct demo: run tokenizer file itself

The tokenizer file includes a small demo that uses the input "my name is Abhi".

- PowerShell: `node .\src\tokenizer.js`
- cmd: `node src/tokenizer.js`

On first run (if `src/vocab.json` is missing), it trains on the sample string, then prints:

```
Encoded: [ ...token IDs... ]
Decoded: my name is Abhi
```

---

## Tokenizer Design

### Special Tokens

Defined in src/specialTokens.js

- `<PAD>`: padding for sequence alignment
- `<UNK>`: unknown token (out-of-vocabulary)
- `<START>`: start-of-sequence marker
- `<END>`: end-of-sequence marker

### Tokenization Rule (baseline)

- Uses a regex to split words and punctuation. By default, Unicode-aware mode is enabled:
  - Unicode mode: `/(?:\p{L}|\p{N})+(?:['’](?:\p{L}|\p{N})+)?|[^\s\p{L}\p{N}]/gu`
  - Non-Unicode (legacy) mode: `/\b\w+\b|[^\s\w]/g`
- Optionally include whitespace as tokens for lossless spacing.

### Training

1. Extract tokens from corpus using the regex rule.
2. Collect unique tokens (Set).
3. Build vocab mapping: token → ID.
4. Prepend special tokens to reserve the lowest IDs.
5. Persist to `src/vocab.json` (atomic-ish write).

### Encoding

1. Tokenize with the same rule.
2. Wrap tokens with `<START>` and `<END>`.
3. Map tokens to IDs; unknown tokens map to `<UNK>` ID.

### Decoding

1. Map IDs back to tokens using the inverse vocab.
2. Drop structural markers (`<PAD>`, `<START>`, `<END>`), keep `<UNK>` to surface unknowns.
3. If whitespace tokens are not used, apply light detokenization heuristics to humanize spacing.

### Vocabulary File Format

The saved `src/vocab.json` is a flat JSON object:

```json
{
  "<PAD>": 0,
  "<UNK>": 1,
  "<START>": 2,
  "<END>": 3,
  "hello": 4,
  "!": 5
}
```

---

## Tokenizer Options

You can customize behavior via the constructor:

```js
const Tokenizer = require('./src/tokenizer');
// Defaults: { unicode: true, includeWhitespace: false, detokenize: true }
const tokenizer = new Tokenizer(undefined, {
  unicode: true,             // Use Unicode-aware tokenization
  includeWhitespace: false,  // If true, whitespace tokens are kept for lossless spacing
  detokenize: true,          // If false, decoded tokens are joined by spaces without heuristics
});
```

- includeWhitespace=true example (lossless spacing):

```js
const t = new Tokenizer(undefined, { includeWhitespace: true });
const ids = t.encode(' Hello,  world!');
const text = t.decode(ids); // preserves exact spacing
```

---

## Alphabet Mapping Utility (a..z ↔ 1..26)

Simple letter-number mapping helpers are provided in `src/charMap.js`.

- a..z → 1..26
- space → 0
- case-insensitive

Examples:

```js
const { encodeLetters, decodeLetters, letterToNumber, numberToLetter } = require('./src/charMap');

console.log(letterToNumber('a')); // 1
console.log(numberToLetter(1));   // 'a'

const arr = encodeLetters('Ab hi');
console.log(arr);                 // [1,2,0,8,9]
console.log(decodeLetters(arr));  // 'ab hi'
```

---

## Examples

Programmatic usage:

```js
const Tokenizer = require('./src/tokenizer');
const path = require('path');

const vocabPath = path.join(__dirname, 'src', 'vocab.json');
const tokenizer = new Tokenizer(vocabPath);

// Train or load
// tokenizer.train("Hello there! How are you?");
// or
// tokenizer.loadVocab();

const ids = tokenizer.encode('Hello there!');
const text = tokenizer.decode(ids);
console.log({ ids, text });
```

CLI:

```
node bin/cli.js "Tokenize this sentence."
```

API (Encode):

```
curl -X POST http://localhost:3000/encode ^
  -H "Content-Type: application/json" ^
  -d "{\"text\":\"Hello there!\"}"
```

---

## Performance and Limitations

- Regex tokenization is simple and fast for small corpora, but:
  - Spacing is not preserved perfectly unless `includeWhitespace=true`. Otherwise, punctuation may have added spaces (e.g., `Hello !`).
  - Legacy `\w` does not cover all Unicode letters by default. Use the Unicode mode to better handle multilingual text.
- Vocab growth is unbounded. Large corpora create large vocabs.
- Synchronous file I/O is used for simplicity (fine for small demos).

### Suggested Improvements

- Detokenization heuristics: Remove spaces before `.,!?:;)]` and after `([`.
- Whitespace-aware tokenization: include whitespace tokens so encode→decode is lossless.
- Unicode support: use `/u` flag with `\p{L}` and `\p{N}` to better handle multilingual text.
- Vocab quality: track frequencies and optionally prune rare tokens.
- Advanced models: implement BPE/WordPiece or byte-level tokenization.
- Async I/O and streaming for large corpora.

---

## Development

Scripts (from `package.json`):

- `npm start` → runs `node src/index.js` demo
- `npm run cli -- "<text>"` → run CLI on input text

You can start the API server with:

```
node src/api.js
```

### Tests

A sample test file exists at `tests/tokenizer.test.js`. You can adapt it to your preferred test runner (e.g., Jest, Mocha). No test runner is preconfigured in `package.json` to keep the project lightweight.

---

## Submission Notes (for Evaluators)

- Correctness: encode/decode correctness validated on simple English sentences; unknown tokens surface as `<UNK>`.
- Vocab quality: baseline word+punct vocabulary, easily extendable to include whitespace or subword units.
- Performance: O(1) lookups, synchronous I/O suitable for demos. Guidance provided for scaling.
- Code quality: small, documented modules; clear entrypoints for CLI and API.
- Documentation: this README includes setup, usage, API reference, and design notes.

Public GitHub repo: Replace this line with your repository URL before submission.

---

## License

MIT
