import { projects } from '@/lib/data';

// The order projects appear in, and the colour of each kind of work.
export const ORDER = ['checksum', 'driver-analysis', 'examguide', 'self-healing', 'realpro', 'vall', 'mental-health'];
export const KIND_COLOUR = { Systems: '#2ee59d', Security: '#ff4d4d', 'Applied AI': '#9b7bff', Products: '#ffd23f' };

export const WORK = ORDER.map((id) => projects.find((p) => p.id === id));

// Each exhibit in the work section: what was wrong, what he did, and what came of it. From the same facts.
export const EXHIBIT = {
  'driver-analysis': {
    problem: 'Checking one Windows driver for security holes took hours.',
    did: 'During my internship at Dell I worked on tooling that pairs Ghidra with language models running locally, so the assessment is automated.',
    result: '96% detection accuracy, and hours of analysis cut to minutes.',
  },
  vall: {
    problem: 'A social app made for one campus.',
    did: 'I’m a founding member and its designer. I led the design of the AI-assisted learning module and the campus marketplace.',
    result: 'More than 600 active users.',
  },
  examguide: {
    problem: 'A syllabus doesn’t say which topics matter most in the exam.',
    did: 'I matched past questions to topics by meaning, and linked the topics whose material overlaps by more than 35%.',
    result: 'A ranked list of topics and an interactive map of how they connect.',
  },
  realpro: {
    problem: 'A denim brand, Lemon, needed a shop and its stock in one system.',
    did: 'I built the storefront and the inventory engine behind it.',
    result: 'Live, and managing more than 1,500 units.',
  },
  checksum: {
    problem: 'Splitting expenses usually means an account on someone’s server.',
    did: 'I built an Android app where every phone keeps the group’s signed ledger and syncs directly with the others.',
    result: 'Open source, with five releases so far.',
  },
  'self-healing': {
    problem: 'What happens to a site when one of its servers dies?',
    did: 'I put Nginx in front of three Docker replicas and added a kill switch to crash them on purpose.',
    result: 'The cluster recovers, with live health for every node.',
  },
  'mental-health': {
    problem: 'Can a model help predict a mental-health condition?',
    did: 'I trained a classifier on Vertex AI and served it through a Flask web app.',
    result: 'Built during the Smartbridge machine-learning programme.',
  },
};

// Where each kind of skill was used. The skills named here are the ones a project documents.
export const PROOF = {
  'AI & ML': { used: ['LLMs', 'RAG', 'NLP', 'Vertex AI'], in: ['driver-analysis', 'examguide', 'mental-health'] },
  Languages: { used: ['Python', 'Kotlin', 'Rust'], in: ['checksum', 'examguide'] },
  'Web & Backend': { used: ['Next.js', 'React', 'Flask', 'Tailwind CSS', 'Three.js'], in: ['realpro', 'vall', 'self-healing'], link: ['/flythrough', '3D edition of this site'] },
  Data: { used: ['MongoDB', 'Supabase'], in: ['realpro', 'vall'] },
  'Cloud & DevOps': { used: ['Docker', 'Google Cloud'], in: ['self-healing', 'mental-health'] },
  Security: { used: ['Ghidra', 'Static Analysis'], in: ['driver-analysis'] },
  'Core CS': { used: [], in: [], link: ['#education', 'Coursework at VIT'] },
};

export const colourOf = (p) => KIND_COLOUR[p.type] ?? '#f5f5f7';

// Every project taken apart into the same four layers. Only parts that are documented are listed.
export const LAYERS = [
  {
    id: 'ui',
    name: 'Interface',
    parts: {
      checksum: 'Kotlin and Jetpack Compose',
      examguide: 'Interactive knowledge graph',
      'self-healing': 'Live uptime, CPU and memory per node',
      realpro: 'Next.js 15 storefront',
      vall: 'Learning module and marketplace, which I designed',
      'mental-health': 'Flask web app',
    },
  },
  {
    id: 'backend',
    name: 'Backend',
    parts: {
      checksum: 'No server: phones sync directly',
      'driver-analysis': 'Language models running locally',
      'self-healing': 'Nginx in front of three Docker replicas',
      realpro: 'Supabase',
      'mental-health': 'Flask',
    },
  },
  {
    id: 'algo',
    name: 'Algorithms',
    parts: {
      checksum: 'Rust ledger core, checked by a model checker',
      'driver-analysis': 'Ghidra decompilation and static analysis',
      examguide: 'SBERT embeddings, RAG and community detection',
      'self-healing': 'A kill switch that crashes nodes on purpose',
      'mental-health': 'A classifier trained on Vertex AI',
    },
  },
  {
    id: 'data',
    name: 'Data',
    parts: {
      checksum: 'SQLite on each phone',
      examguide: 'Syllabus and past exam papers',
      realpro: 'Inventory of more than 1,500 units',
      vall: 'MongoDB',
    },
  },
];

export const partsOf = (id) => LAYERS.filter((l) => l.parts[id]).map((l) => ({ layer: l.name, part: l.parts[id] }));
