#!/usr/bin/env node
'use strict';

const Tokenizer = require('../src/tokenizer');
const path = require('path');
const fs = require('fs');

const vocabFile = path.join(__dirname, '../src/vocab.json');
const tokenizer = new Tokenizer(vocabFile);

// Parse input text from argv
const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: custom-tokenizer "<text to encode>"');
  console.error('Example: custom-tokenizer "Hello world!"');
  console.error('Or via npm: npm run cli -- "Hello world!"');
  process.exit(1);
}
const inputText = args.join(' ');

// Load or train vocabulary
try {
  if (fs.existsSync(vocabFile)) {
    tokenizer.loadVocab();
  } else {
    console.log('📚 Training vocabulary on input text...');
    tokenizer.train(inputText);
  }
} catch (e) {
  console.error('Failed to prepare vocabulary:', e.message);
  process.exit(1);
}

// Encode/decode
try {
  const ids = tokenizer.encode(inputText);
  const decoded = tokenizer.decode(ids);

  console.log('📥 Input:', inputText);
  console.log('🔢 Encoded:', JSON.stringify(ids));
  console.log('📤 Decoded:', decoded);
} catch (e) {
  console.error('Error:', e.message);
  process.exit(1);
}
