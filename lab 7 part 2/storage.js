/**
 * Lab 7 Part 2: Persistent Storage Layer
 * Manages persistent JSON files in the /data directory using Node.js fs/promises.
 */

const fs = require('node:fs/promises');
const path = require('node:path');

const DATA_DIR = path.join(__dirname, 'data');

// Initial seed data based on Lab 3 Ecommerce (Chord Masters)
const INITIAL_DATA = {
  products: [
    {
      id: 1,
      name: 'Classic Acoustic',
      price: 850.00,
      category: 'Acoustic',
      description: 'Handcrafted spruce top acoustic guitar with warm resonance.',
      image: '/images/acoustic_guitar_1790777072176.jpg',
      inStock: true,
      stock: 12
    },
    {
      id: 2,
      name: 'Neon Stratocaster',
      price: 1299.00,
      category: 'Electric',
      description: 'Iconic custom electric guitar with high-output single-coil pickups.',
      image: '/images/electric_guitar_1790777083554.jpg',
      inStock: true,
      stock: 8
    },
    {
      id: 3,
      name: 'Funky P-Bass',
      price: 1100.00,
      category: 'Bass',
      description: 'Punchy low-end precision bass for funk and groove masters.',
      image: '/images/bass_guitar_1790777092364.jpg',
      inStock: true,
      stock: 5
    },
    {
      id: 4,
      name: 'Studio Drum Kit',
      price: 2500.00,
      category: 'Drums',
      description: '5-piece maple shell studio recording drum kit with hardware.',
      image: '/images/drum_kit_1790777105381.jpg',
      inStock: true,
      stock: 3
    },
    {
      id: 5,
      name: 'Concert Grand Piano',
      price: 15000.00,
      category: 'Keys',
      description: 'Full 88-key acoustic concert grand with rich dynamic expressiveness.',
      image: '/images/grand_piano_1790777120685.jpg',
      inStock: true,
      stock: 2
    },
    {
      id: 6,
      name: 'Analog Poly-Synth',
      price: 2100.00,
      category: 'Keys & Synth',
      description: 'Vintage-style 8-voice analog polyphonic synthesizer with onboard FX.',
      image: '/images/keyboard_synth_1790777134311.jpg',
      inStock: true,
      stock: 6
    },
    {
      id: 7,
      name: 'Concert Grand Harp',
      price: 8200.00,
      category: 'Orchestra',
      description: '47-string pedal acoustic harp with gold gilding and exquisite voice.',
      image: '/images/harp_1790777148947.jpg',
      inStock: true,
      stock: 1
    }
  ],
  cart: [],
  users: [
    {
      id: 1,
      name: 'Admin User',
      email: 'admin@chordmasters.com',
      password: 'password123',
      role: 'admin',
      createdAt: new Date().toISOString()
    }
  ],
  orders: []
};

/**
 * Initializes the storage directory and seed files if they don't exist.
 */
async function initStorage() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    for (const [collection, data] of Object.entries(INITIAL_DATA)) {
      const filePath = path.join(DATA_DIR, `${collection}.json`);
      try {
        await fs.access(filePath);
      } catch {
        // File does not exist, write initial seed
        await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
      }
    }
  } catch (err) {
    console.error('Error initializing storage:', err);
  }
}

/**
 * Reads a collection from its persistent JSON file.
 * @param {string} collection - Name of collection ('products', 'cart', 'users', 'orders')
 * @returns {Promise<Array>}
 */
async function readCollection(collection) {
  const filePath = path.join(DATA_DIR, `${collection}.json`);
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(content);
  } catch (err) {
    if (err.code === 'ENOENT') {
      const initial = INITIAL_DATA[collection] || [];
      await writeCollection(collection, initial);
      return initial;
    }
    throw err;
  }
}

/**
 * Writes data into the collection's persistent JSON file.
 * @param {string} collection - Name of collection
 * @param {Array} data - Data to persist
 */
async function writeCollection(collection, data) {
  const filePath = path.join(DATA_DIR, `${collection}.json`);
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

module.exports = {
  initStorage,
  readCollection,
  writeCollection
};
