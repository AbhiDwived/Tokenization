/**
 * src/api.js
 * Simple Express API for the Tokenizer
 */
'use strict';

const express = require('express');
const Tokenizer = require('./tokenizer');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(express.json({ limit: '1mb' }));

const vocabFile = path.join(__dirname, 'vocab.json');
const tokenizer = new Tokenizer(vocabFile);

// Try to load vocab at startup if available
try {
  if (fs.existsSync(vocabFile)) {
    tokenizer.loadVocab();
    console.log(`✅ Vocab loaded. Tokens: ${Object.keys(tokenizer.vocab).length}`);
  } else {
    console.log('⚠️ No vocab.json found. Train via POST /train or create a vocab.json file.');
  }
} catch (err) {
  console.error('Error loading vocab at startup:', err.message);
}

app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Return vocab (for debugging)
app.get('/vocab', (req, res) => {
  if (!tokenizer.vocab || Object.keys(tokenizer.vocab).length === 0) {
    return res.status(404).json({ error: 'No vocab loaded. Train first.' });
  }
  return res.json({ size: Object.keys(tokenizer.vocab).length, vocab: tokenizer.vocab });
});

// Train tokenizer from a JSON body { "corpus": "long text ..." }
app.post('/train', (req, res) => {
  const { corpus } = req.body || {};
  if (!corpus || typeof corpus !== 'string') {
    return res.status(400).json({ error: 'Missing "corpus" string in request body.' });
  }
  try {
    tokenizer.train(corpus);
    return res.json({ message: 'trained', vocabSize: Object.keys(tokenizer.vocab).length });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: e.message });
  }
});

// Encode -> { "text": "..." } => { ids: [...], decoded: "..." }
app.post('/encode', (req, res) => {
  const { text } = req.body || {};
  if (!text || typeof text !== 'string') {
    return res.status(400).json({ error: 'Missing "text" string in request body.' });
  }
  try {
    if (!tokenizer.vocab || Object.keys(tokenizer.vocab).length === 0) {
      if (fs.existsSync(vocabFile)) tokenizer.loadVocab();
      else return res.status(400).json({ error: 'No vocab available. Train first via /train.' });
    }
    const ids = tokenizer.encode(text);
    const decoded = tokenizer.decode(ids);
    return res.json({ ids, decoded });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: e.message });
  }
});

// Decode -> { "ids": [1,2,3] } => { decoded: "..." }
app.post('/decode', (req, res) => {
  const { ids } = req.body || {};
  if (!Array.isArray(ids)) {
    return res.status(400).json({ error: 'Missing "ids" array in request body.' });
  }
  try {
    if (!tokenizer.inverseVocab || Object.keys(tokenizer.inverseVocab).length === 0) {
      if (fs.existsSync(vocabFile)) tokenizer.loadVocab();
      else return res.status(400).json({ error: 'No vocab available. Train first via /train.' });
    }
    const decoded = tokenizer.decode(ids);
    return res.json({ decoded });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: e.message });
  }
});

// Optional: reload vocab from disk
app.post('/reload-vocab', (req, res) => {
  try {
    if (!fs.existsSync(vocabFile)) return res.status(404).json({ error: 'vocab.json not found' });
    tokenizer.loadVocab();
    return res.json({ message: 'vocab reloaded', vocabSize: Object.keys(tokenizer.vocab).length });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: e.message });
  }
});

// Central error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Tokenizer API listening on http://localhost:${PORT}`));
