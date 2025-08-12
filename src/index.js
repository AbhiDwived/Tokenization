'use strict';

const Tokenizer = require('./tokenizer');
const fs = require('fs');
const path = require('path');

const vocabFile = path.join(__dirname, 'vocab.json');
const tokenizer = new Tokenizer(vocabFile);

// Demo input per requirement
const input = 'my name is Abhi';

// Train tokenizer (only if vocab doesn't exist), else load
if (!fs.existsSync(vocabFile)) {
  tokenizer.train(input);
} else {
  tokenizer.loadVocab();
}

// Encode and decode
const encoded = tokenizer.encode(input);
const decoded = tokenizer.decode(encoded);

// Output
console.log('Encoded:', JSON.stringify(encoded));
console.log('Decoded:', decoded);
