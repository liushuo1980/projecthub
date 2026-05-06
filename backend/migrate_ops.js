const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'src', '../database.sqlite'));

try {
  // Update Users Table
  db.exec(`ALTER TABLE users ADD COLUMN last_login_at DATETIME;`);
  db.exec(`ALTER TABLE users ADD COLUMN updated_at DATETIME;`);
  db.exec(`ALTER TABLE users ADD COLUMN updated_by INTEGER;`);
} catch (e) { /* ignore if exists */ }

try {
  // Update Projects Table
  db.exec(`ALTER TABLE projects ADD COLUMN important_principles TEXT;`);
  db.exec(`ALTER TABLE projects ADD COLUMN created_by INTEGER;`);
  db.exec(`ALTER TABLE projects ADD COLUMN updated_by INTEGER;`);
} catch (e) { /* ignore if exists */ }

try {
  // Update Memberships Table (Permissions)
  db.exec(`ALTER TABLE memberships ADD COLUMN permissions TEXT DEFAULT '[]';`);
  db.exec(`ALTER TABLE memberships ADD COLUMN updated_at DATETIME;`);
  db.exec(`ALTER TABLE memberships ADD COLUMN updated_by INTEGER;`);
} catch (e) { /* ignore if exists */ }

// Create Operations Tables
db.exec(`
  CREATE TABLE IF NOT EXISTS project_finances (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    type TEXT CHECK(type IN ('income', 'expense')) NOT NULL,
    amount REAL NOT NULL,
    date TEXT NOT NULL,
    title TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_by INTEGER,
    FOREIGN KEY (project_id) REFERENCES projects(id)
  );

  CREATE TABLE IF NOT EXISTS project_experiences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_by INTEGER,
    FOREIGN KEY (project_id) REFERENCES projects(id)
  );

  CREATE TABLE IF NOT EXISTS project_milestones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    event TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_by INTEGER,
    FOREIGN KEY (project_id) REFERENCES projects(id)
  );

  CREATE TABLE IF NOT EXISTS project_positions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    task TEXT,
    user_ids TEXT DEFAULT '[]',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_by INTEGER,
    FOREIGN KEY (project_id) REFERENCES projects(id)
  );

  CREATE TABLE IF NOT EXISTS project_work_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_by INTEGER,
    FOREIGN KEY (project_id) REFERENCES projects(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

console.log("Database schema successfully upgraded.");
