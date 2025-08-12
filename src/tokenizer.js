'use strict';

const fs = require('fs');
const path = require('path');
const SPECIAL_TOKENS = require('./specialTokens');

class Tokenizer {
  constructor(vocabPath = path.join(__dirname, 'vocab.json'), options = {}) {
    this.vocabPath = vocabPath;
    this.options = {
      unicode: true,
      includeWhitespace: false,
      detokenize: true,
      ...options,
    };

    this.vocab = {};
    this.inverseVocab = {};

    this.wordRegex = this.options.unicode
      ? /(?:\p{L}|\p{N})+(?:['’](?:\p{L}|\p{N})+)?|[^\s\p{L}\p{N}]/gu
      : /\b\w+\b|[^\s\w]/g;

    // If including whitespace, capture runs of whitespace as tokens
    this.wsWordRegex = this.options.unicode
      ? /(?:\p{L}|\p{N})+(?:['’](?:\p{L}|\p{N})+)?|\s+|[^\s\p{L}\p{N}]/gu
      : /\b\w+\b|\s+|[^\s\w]/g;
  }

  tokenize(text) {
    if (typeof text !== 'string') return [];
    const rx = this.options.includeWhitespace ? this.wsWordRegex : this.wordRegex;
    const tokens = text.match(rx) || [];
    return tokens;
  }

  detokenize(tokens) {
    if (!Array.isArray(tokens) || tokens.length === 0) return '';

    // If whitespace tokens are present, preserve them verbatim.
    if (this.options.includeWhitespace) {
      return tokens.join('');
    }

    // Basic punctuation rules
    const noSpaceBefore = new Set(['.', ',', '!', '?', ':', ';', ')', ']', '}', '»']);
    const noSpaceAfter = new Set(['(', '[', '{', '«', '“', '‘', '"', "'"]); // opening quotes/brackets

    let out = '';
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const prev = i > 0 ? tokens[i - 1] : '';
      const shouldNoSpaceBefore = noSpaceBefore.has(tok);
      const shouldNoSpaceAfterPrev = noSpaceAfter.has(prev);
      const needSpace = !(i === 0 || shouldNoSpaceBefore || shouldNoSpaceAfterPrev);
      out += (needSpace ? ' ' : '') + tok;
    }

    return out.trim();
  }

  train(text) {
    const tokens = this.tokenize(text);

    // Unique token set
    const uniqueTokens = new Set(tokens);

    // Start with special tokens (fixed IDs)
    const allTokens = [
      SPECIAL_TOKENS.PAD,
      SPECIAL_TOKENS.UNK,
      SPECIAL_TOKENS.START,
      SPECIAL_TOKENS.END,
      ...uniqueTokens,
    ];

    // Build vocab: token -> ID
    this.vocab = {};
    allTokens.forEach((token, idx) => {
      this.vocab[token] = idx;
    });

    // Reverse vocab: ID -> token
    this.inverseVocab = Object.fromEntries(
      Object.entries(this.vocab).map(([k, v]) => [v, k])
    );

    // Atomic-ish save: write to tmp then rename
    const tmpPath = `${this.vocabPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.vocab, null, 2));
    fs.renameSync(tmpPath, this.vocabPath);

    console.log(
      `✅ Vocabulary trained with ${allTokens.length} tokens. Saved to ${path.basename(
        this.vocabPath
      )}`
    );
  }

  loadVocab() {
    if (!fs.existsSync(this.vocabPath)) {
      throw new Error('❌ No vocab file found. Train the tokenizer first.');
    }
    const vocabData = fs.readFileSync(this.vocabPath, 'utf8');
    if (!vocabData) {
      throw new Error('❌ Vocab file is empty. Train the tokenizer first.');
    }
    this.vocab = JSON.parse(vocabData);
    this.inverseVocab = Object.fromEntries(
      Object.entries(this.vocab).map(([k, v]) => [v, k])
    );
  }

  encode(text) {
    if (!this.vocab || Object.keys(this.vocab).length === 0) {
      throw new Error('❌ Vocab not loaded. Call loadVocab() first.');
    }

    let tokens = this.tokenize(text);
    tokens = [SPECIAL_TOKENS.START, ...tokens, SPECIAL_TOKENS.END];

    return tokens.map((token) =>
      Object.prototype.hasOwnProperty.call(this.vocab, token)
        ? this.vocab[token]
        : this.vocab[SPECIAL_TOKENS.UNK]
    );
  }

  decode(tokenIds) {
    const tokens = tokenIds
      .map((id) => this.inverseVocab[id] ?? SPECIAL_TOKENS.UNK)
      // Remove only structural tokens; keep <UNK> visible
      .filter(
        (t) => t !== SPECIAL_TOKENS.PAD && t !== SPECIAL_TOKENS.START && t !== SPECIAL_TOKENS.END
      );

    if (!this.options.detokenize) {
      return tokens.join(' ');
    }
    return this.detokenize(tokens);
  }
}

module.exports = Tokenizer;

// Run a demo when executed directly: node src/tokenizer.js
if (require.main === module) {
  const tokenizer = new Tokenizer();
  const sample = "my name";
  // Ensure vocab exists: try to load; if missing, train on sample
  try {
    tokenizer.loadVocab();
  } catch (e) {
    tokenizer.train(sample);
  }
  const encoded = tokenizer.encode(sample);
  const decoded = tokenizer.decode(encoded);
  console.log("Encoded:", JSON.stringify(encoded));
  console.log("Decoded:", decoded);
}