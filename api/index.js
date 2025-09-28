const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Database setup
let db;

function initDatabase() {
  if (!db) {
    // Use in-memory database for Vercel (you might want to use a cloud database in production)
    db = new sqlite3.Database(':memory:');
    
    // Create tables
    db.serialize(() => {
      // Users table
      db.run(`CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'student',
        full_name TEXT,
        year_group_id INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // Year groups table
      db.run(`CREATE TABLE year_groups (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        age_range TEXT
      )`);

      // Tests table
      db.run(`CREATE TABLE tests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        year_group_id INTEGER,
        is_adaptive BOOLEAN DEFAULT 0,
        time_limit INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`);

      // Test sections table
      db.run(`CREATE TABLE test_sections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        test_id INTEGER,
        name TEXT NOT NULL,
        description TEXT,
        time_limit INTEGER,
        question_count INTEGER,
        difficulty_level INTEGER DEFAULT 1,
        FOREIGN KEY (test_id) REFERENCES tests (id)
      )`);

      // Questions table
      db.run(`CREATE TABLE questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        section_id INTEGER,
        question_text TEXT NOT NULL,
        question_type TEXT NOT NULL,
        difficulty_level INTEGER DEFAULT 1,
        FOREIGN KEY (section_id) REFERENCES test_sections (id)
      )`);

      // Question options table
      db.run(`CREATE TABLE question_options (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id INTEGER,
        option_text TEXT NOT NULL,
        is_correct BOOLEAN DEFAULT 0,
        FOREIGN KEY (question_id) REFERENCES questions (id)
      )`);

      // Initialize demo data
      initDemoData();
    });
  }
  return db;
}

function initDemoData() {
  const saltRounds = 10;
  
  // Create year groups
  const yearGroups = [
    { name: 'Year 3', description: 'Year 3 students', age_range: 'Age 7-8' },
    { name: 'Year 4', description: 'Year 4 students', age_range: 'Age 8-9' },
    { name: 'Year 5', description: 'Year 5 students', age_range: 'Age 9-10' },
    { name: 'Year 6', description: 'Year 6 students', age_range: 'Age 10-11' }
  ];

  yearGroups.forEach(group => {
    db.run('INSERT INTO year_groups (name, description, age_range) VALUES (?, ?, ?)',
      [group.name, group.description, group.age_range]);
  });

  // Create demo users
  const demoUsers = [
    { username: 'admin', email: 'admin@school.edu', password: 'admin123', role: 'admin', full_name: 'System Administrator' },
    { username: 'teacher1', email: 'teacher1@school.edu', password: 'teacher123', role: 'teacher', full_name: 'Jane Smith' },
    { username: 'john_doe', email: 'john@school.edu', password: 'student123', role: 'student', full_name: 'John Doe', year_group_id: 1 },
    { username: 'jane_smith', email: 'jane@school.edu', password: 'student123', role: 'student', full_name: 'Jane Smith', year_group_id: 1 },
    { username: 'mike_johnson', email: 'mike@school.edu', password: 'student123', role: 'student', full_name: 'Mike Johnson', year_group_id: 1 },
    { username: 'mike_wilson', email: 'mike.wilson@school.edu', password: 'student123', role: 'student', full_name: 'Mike Wilson', year_group_id: 1 }
  ];

  demoUsers.forEach(user => {
    const hashedPassword = bcrypt.hashSync(user.password, saltRounds);
    db.run('INSERT INTO users (username, email, password_hash, role, full_name, year_group_id) VALUES (?, ?, ?, ?, ?, ?)',
      [user.username, user.email, hashedPassword, user.role, user.full_name, user.year_group_id || null]);
  });

  // Create CAT4 test
  db.run('INSERT INTO tests (name, description, year_group_id, is_adaptive, time_limit) VALUES (?, ?, ?, ?, ?)',
    ['CAT4 Cognitive Abilities Test', 'Comprehensive cognitive abilities assessment for Year 3 students', 1, 1, 40]);

  // Create test sections
  const sections = [
    { name: 'Figure Classification', description: 'Visual pattern recognition', time_limit: 10, question_count: 2, difficulty_level: 1 },
    { name: 'Verbal Classification', description: 'Word categorization', time_limit: 8, question_count: 2, difficulty_level: 1 },
    { name: 'Number Series', description: 'Mathematical patterns', time_limit: 10, question_count: 2, difficulty_level: 1 },
    { name: 'Figure Recognition', description: 'Spatial reasoning', time_limit: 12, question_count: 2, difficulty_level: 1 }
  ];

  sections.forEach(section => {
    db.run('INSERT INTO test_sections (test_id, name, description, time_limit, question_count, difficulty_level) VALUES (?, ?, ?, ?, ?, ?)',
      [1, section.name, section.description, section.time_limit, section.question_count, section.difficulty_level]);
  });

  // Add sample questions
  const questions = [
    { section_id: 1, question_text: 'Look at the shapes below. Which shape is different from the others?', question_type: 'multiple_choice', difficulty_level: 1 },
    { section_id: 1, question_text: 'Which shape completes the pattern?', question_type: 'multiple_choice', difficulty_level: 1 },
    { section_id: 2, question_text: 'green blue red - These three words are similar. Choose the word that goes with them.', question_type: 'multiple_choice', difficulty_level: 1 },
    { section_id: 2, question_text: 'cat dog bird - These three words are similar. Choose the word that goes with them.', question_type: 'multiple_choice', difficulty_level: 1 }
  ];

  questions.forEach(question => {
    db.run('INSERT INTO questions (section_id, question_text, question_type, difficulty_level) VALUES (?, ?, ?, ?)',
      [question.section_id, question.question_text, question.question_type, question.difficulty_level]);
  });

  // Add sample options
  const options = [
    // Question 1 options
    { question_id: 1, option_text: 'Circle', is_correct: 0 },
    { question_id: 1, option_text: 'Square', is_correct: 0 },
    { question_id: 1, option_text: 'Triangle', is_correct: 1 },
    { question_id: 1, option_text: 'Rectangle', is_correct: 0 },
    { question_id: 1, option_text: 'Pentagon', is_correct: 0 },
    
    // Question 2 options
    { question_id: 2, option_text: 'Star', is_correct: 1 },
    { question_id: 2, option_text: 'Circle', is_correct: 0 },
    { question_id: 2, option_text: 'Square', is_correct: 0 },
    { question_id: 2, option_text: 'Triangle', is_correct: 0 },
    { question_id: 2, option_text: 'Diamond', is_correct: 0 },
    
    // Question 3 options
    { question_id: 3, option_text: 'yellow', is_correct: 1 },
    { question_id: 3, option_text: 'big', is_correct: 0 },
    { question_id: 3, option_text: 'fast', is_correct: 0 },
    { question_id: 3, option_text: 'happy', is_correct: 0 },
    { question_id: 3, option_text: 'loud', is_correct: 0 },
    
    // Question 4 options
    { question_id: 4, option_text: 'fish', is_correct: 1 },
    { question_id: 4, option_text: 'car', is_correct: 0 },
    { question_id: 4, option_text: 'book', is_correct: 0 },
    { question_id: 4, option_text: 'chair', is_correct: 0 },
    { question_id: 4, option_text: 'tree', is_correct: 0 }
  ];

  options.forEach(option => {
    db.run('INSERT INTO question_options (question_id, option_text, is_correct) VALUES (?, ?, ?)',
      [option.question_id, option.option_text, option.is_correct]);
  });
}

// Middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid token' });
    }
    req.user = user;
    next();
  });
}

// Main handler
module.exports = async (req, res) => {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Initialize database
  initDatabase();

  const { url, method } = req;
  const path = url.replace('/api', '');

  try {
    // Auth routes
    if (path === '/auth/login' && method === 'POST') {
      const { username, password } = req.body;

      return new Promise((resolve) => {
        db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
          if (err || !user) {
            res.status(401).json({ message: 'Invalid credentials' });
            return resolve();
          }

          if (bcrypt.compareSync(password, user.password_hash)) {
            const token = jwt.sign(
              { id: user.id.toString(), username: user.username, role: user.role },
              JWT_SECRET,
              { expiresIn: '24h' }
            );

            res.json({
              access_token: token,
              user: {
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role,
                full_name: user.full_name,
                year_group_id: user.year_group_id
              }
            });
          } else {
            res.status(401).json({ message: 'Invalid credentials' });
          }
          resolve();
        });
      });
    }

    if (path === '/auth/me' && method === 'GET') {
      return new Promise((resolve) => {
        authenticateToken(req, res, () => {
          db.get('SELECT * FROM users WHERE id = ?', [req.user.id], (err, user) => {
            if (err || !user) {
              res.status(404).json({ message: 'User not found' });
              return resolve();
            }

            res.json({
              id: user.id,
              username: user.username,
              email: user.email,
              role: user.role,
              full_name: user.full_name,
              year_group_id: user.year_group_id
            });
            resolve();
          });
        });
      });
    }

    // Students routes
    if (path === '/students' && method === 'GET') {
      return new Promise((resolve) => {
        authenticateToken(req, res, () => {
          db.all('SELECT * FROM users WHERE role = "student"', (err, students) => {
            if (err) {
              res.status(500).json({ message: 'Database error' });
              return resolve();
            }
            res.json(students.map(s => ({
              id: s.id,
              username: s.username,
              email: s.email,
              full_name: s.full_name,
              year_group_id: s.year_group_id
            })));
            resolve();
          });
        });
      });
    }

    // Tests routes
    if (path === '/tests' && method === 'GET') {
      return new Promise((resolve) => {
        authenticateToken(req, res, () => {
          db.all(`
            SELECT t.*, yg.name as year_group_name 
            FROM tests t 
            LEFT JOIN year_groups yg ON t.year_group_id = yg.id
          `, (err, tests) => {
            if (err) {
              res.status(500).json({ message: 'Database error' });
              return resolve();
            }
            res.json(tests);
            resolve();
          });
        });
      });
    }

    // Assessment engine routes
    if (path.startsWith('/assessment/') && method === 'GET') {
      const testId = path.split('/')[2];
      return new Promise((resolve) => {
        authenticateToken(req, res, () => {
          db.all(`
            SELECT 
              ts.id as section_id,
              ts.name as section_name,
              ts.description as section_description,
              ts.time_limit,
              ts.question_count,
              ts.difficulty_level,
              q.id as question_id,
              q.question_text,
              q.question_type,
              qo.id as option_id,
              qo.option_text,
              qo.is_correct
            FROM test_sections ts
            LEFT JOIN questions q ON ts.id = q.section_id
            LEFT JOIN question_options qo ON q.id = qo.question_id
            WHERE ts.test_id = ?
            ORDER BY ts.id, q.id, qo.id
          `, [testId], (err, rows) => {
            if (err) {
              res.status(500).json({ message: 'Database error' });
              return resolve();
            }

            // Group the data by sections and questions
            const sections = {};
            rows.forEach(row => {
              if (!sections[row.section_id]) {
                sections[row.section_id] = {
                  id: row.section_id,
                  name: row.section_name,
                  description: row.section_description,
                  time_limit: row.time_limit,
                  question_count: row.question_count,
                  difficulty_level: row.difficulty_level,
                  questions: {}
                };
              }

              if (row.question_id && !sections[row.section_id].questions[row.question_id]) {
                sections[row.section_id].questions[row.question_id] = {
                  id: row.question_id,
                  question_text: row.question_text,
                  question_type: row.question_type,
                  options: []
                };
              }

              if (row.option_id) {
                sections[row.section_id].questions[row.question_id].options.push({
                  id: row.option_id,
                  option_text: row.option_text,
                  is_correct: row.is_correct
                });
              }
            });

            // Convert to arrays
            const result = Object.values(sections).map(section => ({
              ...section,
              questions: Object.values(section.questions)
            }));

            res.json(result);
            resolve();
          });
        });
      });
    }

    // Year groups routes
    if (path === '/year-groups' && method === 'GET') {
      return new Promise((resolve) => {
        authenticateToken(req, res, () => {
          db.all(`
            SELECT yg.*, COUNT(u.id) as student_count
            FROM year_groups yg
            LEFT JOIN users u ON yg.id = u.year_group_id AND u.role = 'student'
            GROUP BY yg.id
          `, (err, yearGroups) => {
            if (err) {
              res.status(500).json({ message: 'Database error' });
              return resolve();
            }
            res.json(yearGroups);
            resolve();
          });
        });
      });
    }

    // Default response
    res.status(404).json({ message: 'Route not found' });

  } catch (error) {
    console.error('API Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};
