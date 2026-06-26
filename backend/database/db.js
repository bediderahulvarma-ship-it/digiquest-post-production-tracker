const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');
const fs = require('fs');

// Resolve database path
const persistentDir = path.resolve(__dirname, '../persistent-data');
let dbPath;
if (fs.existsSync(persistentDir)) {
  dbPath = path.join(persistentDir, 'database.sqlite');
} else {
  dbPath = path.resolve(__dirname, 'database.sqlite');
}
console.log('Connecting to SQLite database at:', dbPath);

// Create or connect to database
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database.');
    // Enable Foreign Key support in SQLite
    db.run('PRAGMA foreign_keys = ON;', (pragmaErr) => {
      if (pragmaErr) {
        console.error('Error enabling foreign keys:', pragmaErr);
      } else {
        console.log('Foreign key support enabled.');
      }
    });
  }
});

// Initialize Tables and Seed Sample Data
db.serialize(() => {
  // 0. Create users table
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL,
      clientName TEXT,
      designation TEXT,
      teamRole TEXT,
      createdAt TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 1. Create customers table
  db.run(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      clientName TEXT UNIQUE NOT NULL,
      email TEXT,
      phone TEXT
    )
  `);

  // 2. Create projects table
  db.run(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      projectName TEXT NOT NULL,
      clientName TEXT NOT NULL,
      colourGrading INTEGER DEFAULT 0,
      audioMix INTEGER DEFAULT 0,
      subtitle INTEGER DEFAULT 0,
      formatConversion INTEGER DEFAULT 0,
      clientSignoff INTEGER DEFAULT 0,
      status TEXT DEFAULT 'Pending',
      notes TEXT,
      deadline TEXT,
      milestones TEXT,
      internalNotes TEXT,
      approverName TEXT,
      approverDesignation TEXT,
      approvalSignature TEXT,
      approvalRating INTEGER,
      approvalFeedback TEXT,
      approvalTimestamp TEXT,
      projectUid TEXT UNIQUE,
      priority TEXT DEFAULT 'Medium',
      coordinatorId INTEGER,
      assignedTeam TEXT,
      estimatedDelivery TEXT,
      actualDelivery TEXT,
      revisionCount INTEGER DEFAULT 0,
      createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
      updatedAt TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (clientName) REFERENCES customers(clientName) ON UPDATE CASCADE
    )
  `);

  // Phase 2: Create company_registrations table
  db.run(`
    CREATE TABLE IF NOT EXISTS company_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      clientName TEXT UNIQUE NOT NULL,
      email TEXT,
      phone TEXT,
      coordinatorUsername TEXT UNIQUE NOT NULL,
      coordinatorPassword TEXT NOT NULL,
      status TEXT DEFAULT 'Pending',
      createdAt TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Phase 2: Create workflow_stages table
  db.run(`
    CREATE TABLE IF NOT EXISTS workflow_stages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      orderIndex INTEGER NOT NULL,
      isActive INTEGER DEFAULT 1
    )
  `);

  // Phase 2: Create project_stages table
  db.run(`
    CREATE TABLE IF NOT EXISTS project_stages (
      projectId INTEGER NOT NULL,
      stageId INTEGER NOT NULL,
      status TEXT DEFAULT 'Pending',
      completedAt TEXT,
      completedBy TEXT,
      PRIMARY KEY (projectId, stageId),
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (stageId) REFERENCES workflow_stages(id) ON DELETE CASCADE
    )
  `);

  // Support schema updates for existing tables (safe ALTER runs)
  db.run("ALTER TABLE projects ADD COLUMN deadline TEXT", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN milestones TEXT", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN internalNotes TEXT", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN approverName TEXT", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN approverDesignation TEXT", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN approvalSignature TEXT", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN approvalRating INTEGER", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN approvalFeedback TEXT", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN approvalTimestamp TEXT", (err) => {});
  
  // Phase 2 alters for projects
  db.run("ALTER TABLE projects ADD COLUMN projectUid TEXT", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN priority TEXT DEFAULT 'Medium'", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN coordinatorId INTEGER", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN assignedTeam TEXT", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN estimatedDelivery TEXT", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN actualDelivery TEXT", (err) => {});
  db.run("ALTER TABLE projects ADD COLUMN revisionCount INTEGER DEFAULT 0", (err) => {});

  // Phase 2 alters for users
  db.run("ALTER TABLE users ADD COLUMN designation TEXT", (err) => {});
  db.run("ALTER TABLE users ADD COLUMN teamRole TEXT", (err) => {});

  // Phase 2 alters for deliverables
  db.run("ALTER TABLE deliverables ADD COLUMN type TEXT DEFAULT 'Preview'", (err) => {});
  db.run("ALTER TABLE deliverables ADD COLUMN status TEXT DEFAULT 'Active'", (err) => {});

  // 3. Create auditLogs table
  db.run(`
    CREATE TABLE IF NOT EXISTS auditLogs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      projectId INTEGER,
      action TEXT NOT NULL,
      timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE
    )
  `);

  // 4. Create comments table (feedback section)
  db.run(`
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      projectId INTEGER NOT NULL,
      author TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      parentId INTEGER,
      category TEXT,
      isRevisionRequest INTEGER DEFAULT 0,
      attachmentName TEXT,
      attachmentPath TEXT,
      isRead INTEGER DEFAULT 0,
      timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE
    )
  `);

  // Alter tables for comments
  db.run("ALTER TABLE comments ADD COLUMN parentId INTEGER", (err) => {});
  db.run("ALTER TABLE comments ADD COLUMN category TEXT", (err) => {});
  db.run("ALTER TABLE comments ADD COLUMN isRevisionRequest INTEGER DEFAULT 0", (err) => {});
  db.run("ALTER TABLE comments ADD COLUMN attachmentName TEXT", (err) => {});
  db.run("ALTER TABLE comments ADD COLUMN attachmentPath TEXT", (err) => {});
  db.run("ALTER TABLE comments ADD COLUMN isRead INTEGER DEFAULT 0", (err) => {});

  // 5. Create notifications table
  db.run(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      projectId INTEGER,
      message TEXT NOT NULL,
      type TEXT DEFAULT 'info',
      recipient TEXT NOT NULL,
      read INTEGER DEFAULT 0,
      timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE
    )
  `);

  // 6. Create deliverables table
  db.run(`
    CREATE TABLE IF NOT EXISTS deliverables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      projectId INTEGER NOT NULL,
      fileName TEXT NOT NULL,
      filePath TEXT NOT NULL,
      versionNumber INTEGER NOT NULL,
      uploadedBy TEXT NOT NULL,
      uploadDate TEXT DEFAULT CURRENT_TIMESTAMP,
      type TEXT DEFAULT 'Preview',
      status TEXT DEFAULT 'Active',
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE
    )
  `);

  // 7. Create reviews table
  db.run(`
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      projectId INTEGER NOT NULL,
      reviewerName TEXT NOT NULL,
      reviewDate TEXT DEFAULT CURRENT_TIMESTAMP,
      action TEXT NOT NULL,
      comments TEXT,
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE
    )
  `);

  // Seed Users if empty
  db.get('SELECT COUNT(*) as count FROM users', (err, row) => {
    if (err) {
      console.error('Error checking users count:', err);
      return;
    }
    
    // Seed default users if table is empty
    if (row.count === 0) {
      console.log('Seeding default users...');
      const adminHash = bcrypt.hashSync('admin123', 10);
      const netflixHash = bcrypt.hashSync('netflix123', 10);
      const warnerHash = bcrypt.hashSync('warner123', 10);
      const disneyHash = bcrypt.hashSync('disney123', 10);
      const digiquestHash = bcrypt.hashSync('digiquest123', 10);

      const insertUser = db.prepare('INSERT INTO users (username, password, role, clientName) VALUES (?, ?, ?, ?)');
      insertUser.run('admin', adminHash, 'ADMIN', null);
      insertUser.run('netflix', netflixHash, 'CLIENT_COORDINATOR', 'Netflix India');
      insertUser.run('warner', warnerHash, 'CLIENT_COORDINATOR', 'Warner Bros. Discovery');
      insertUser.run('disney', disneyHash, 'CLIENT_COORDINATOR', 'Disney+ Hotstar');
      insertUser.run('digiquest', digiquestHash, 'CLIENT_COORDINATOR', 'DigiQuest Promo');
      insertUser.finalize();
    }

    // Always seed superadmin if missing
    db.get("SELECT COUNT(*) as count FROM users WHERE username = 'superadmin'", (errSuper, rowSuper) => {
      if (!errSuper && rowSuper.count === 0) {
        console.log('Seeding superadmin user...');
        const superHash = bcrypt.hashSync('superadmin123', 10);
        db.run("INSERT INTO users (username, password, role, clientName) VALUES ('superadmin', ?, 'SUPER_ADMIN', NULL)", [superHash]);
      }
    });
  });

  // Phase 2: Seed default workflow stages
  db.get('SELECT COUNT(*) as count FROM workflow_stages', (err, row) => {
    if (!err && row.count === 0) {
      console.log('Seeding default workflow stages...');
      const defaultStages = [
        'Project Created',
        'Media Uploaded',
        'Editing',
        'Colour Grading',
        'Audio Mix',
        'Subtitle',
        'Format Conversion',
        'Internal QA',
        'Ready For Review',
        'Client Review',
        'Approved',
        'Archived'
      ];
      const stmt = db.prepare('INSERT INTO workflow_stages (name, orderIndex) VALUES (?, ?)');
      defaultStages.forEach((stage, index) => {
        stmt.run(stage, index + 1);
      });
      stmt.finalize();
    }
  });

  // Seed Customers if empty
  db.get('SELECT COUNT(*) as count FROM customers', (err, row) => {
    if (err) {
      console.error('Error checking customers count:', err);
      return;
    }

    if (row.count === 0) {
      console.log('Seeding default customers...');
      const insertCustomer = db.prepare('INSERT INTO customers (clientName, email, phone) VALUES (?, ?, ?)');
      insertCustomer.run('Warner Bros. Discovery', 'contact@discovery.com', '+1-555-0199');
      insertCustomer.run('Netflix India', 'ops@netflix.in', '+91-22-6688-9999');
      insertCustomer.run('Disney+ Hotstar', 'delivery@hotstar.com', '+91-22-4455-6677');
      insertCustomer.run('DigiQuest Promo', 'promo@digiquest.studio', '+91-40-2345-6789', (err) => {
        if (err) {
          console.error('Customer seeding failed:', err);
          return;
        }
        console.log('Customers seeded. Seeding projects...');
        seedProjects();
      });
      insertCustomer.finalize();
    }
  });
});

function seedProjects() {
  db.serialize(() => {
    // Helper to calculate date string relative to today
    const getDateOffsetString = (daysOffset) => {
      const d = new Date();
      d.setDate(d.getDate() + daysOffset);
      return d.toISOString().split('T')[0];
    };

    const initialMilestones = JSON.stringify([
      { id: 1, title: 'Colour Grading Completed', status: 'Pending', date: '' },
      { id: 2, title: 'Audio Mix Rendered', status: 'Pending', date: '' },
      { id: 3, title: 'Subtitles Burn-in validated', status: 'Pending', date: '' },
      { id: 4, title: 'Master Formats Exported', status: 'Pending', date: '' },
      { id: 5, title: 'Distributor Sign-off Received', status: 'Pending', date: '' }
    ]);

    // project 1: Approved Project (Completed in past, past deadline)
    const p1Deadline = getDateOffsetString(-4);
    db.run(`
      INSERT INTO projects (projectName, clientName, colourGrading, audioMix, subtitle, formatConversion, clientSignoff, status, notes, deadline, milestones, createdAt, updatedAt)
      VALUES (
        'Kingdom of Tigers Documentary', 
        'Warner Bros. Discovery', 
        1, 1, 1, 1, 1, 
        'Approved', 
        'Ready for broadcast. Client approved after final screening.',
        ?,
        ?,
        datetime('now', '-10 days'),
        datetime('now', '-2 days')
      )
    `, [p1Deadline, initialMilestones], function(err1) {
      if (err1) return console.error('Seed project 1 err:', err1);
      const pId = this.lastID;
      db.run(`INSERT INTO auditLogs (projectId, action, timestamp) VALUES (?, 'Project created', datetime('now', '-10 days'))`, pId);
      db.run(`INSERT INTO auditLogs (projectId, action, timestamp) VALUES (?, 'Completed Colour Grading', datetime('now', '-8 days'))`, pId);
      db.run(`INSERT INTO auditLogs (projectId, action, timestamp) VALUES (?, 'Completed Audio Mix', datetime('now', '-7 days'))`, pId);
      db.run(`INSERT INTO auditLogs (projectId, action, timestamp) VALUES (?, 'Completed Subtitles', datetime('now', '-6 days'))`, pId);
      db.run(`INSERT INTO auditLogs (projectId, action, timestamp) VALUES (?, 'Completed Format Conversion', datetime('now', '-4 days'))`, pId);
      db.run(`INSERT INTO auditLogs (projectId, action, timestamp) VALUES (?, 'Client Sign-off completed by Warner Bros. Discovery', datetime('now', '-2 days'))`, pId);

      // Seed comments
      db.run(`INSERT INTO comments (projectId, author, role, content, timestamp) VALUES (?, 'Warner Bros. Coordinator', 'client', 'The color match looks excellent on our reference monitor.', datetime('now', '-3 days'))`, pId);
      db.run(`INSERT INTO comments (projectId, author, role, content, timestamp) VALUES (?, 'Producer John', 'admin', 'Thank you! The ProRes master is ready for download.', datetime('now', '-2 days'))`, pId);
    });

    // project 2: Ready For Review (but pending sign-off) (Deadline is tomorrow)
    const p2Deadline = getDateOffsetString(1);
    db.run(`
      INSERT INTO projects (projectName, clientName, colourGrading, audioMix, subtitle, formatConversion, clientSignoff, status, notes, deadline, milestones, createdAt, updatedAt)
      VALUES (
        'Summer Fashion Ad Campaign', 
        'Netflix India', 
        1, 1, 1, 1, 0, 
        'Ready For Review', 
        'All assets formatted. Waiting for client coordinator approval.',
        ?,
        ?,
        datetime('now', '-5 days'),
        datetime('now', '-1 day')
      )
    `, [p2Deadline, initialMilestones], function(err2) {
      if (err2) return console.error('Seed project 2 err:', err2);
      const pId = this.lastID;
      db.run(`INSERT INTO auditLogs (projectId, action, timestamp) VALUES (?, 'Project created', datetime('now', '-5 days'))`, pId);
      db.run(`INSERT INTO auditLogs (projectId, action, timestamp) VALUES (?, 'Completed Colour Grading', datetime('now', '-4 days'))`, pId);
      db.run(`INSERT INTO auditLogs (projectId, action, timestamp) VALUES (?, 'Completed Audio Mix & Subtitles', datetime('now', '-3 days'))`, pId);
      db.run(`INSERT INTO auditLogs (projectId, action, timestamp) VALUES (?, 'Completed Format Conversion', datetime('now', '-1 day'))`, pId);

      // Seed notifications
      db.run(`INSERT INTO notifications (projectId, message, type, recipient, read, timestamp) VALUES (?, 'Summer Fashion Ad Campaign has been completed and is awaiting client sign-off.', 'info', 'admin', 0, datetime('now', '-1 day'))`, pId);
      db.run(`INSERT INTO notifications (projectId, message, type, recipient, read, timestamp) VALUES (?, 'Your action is required: Please review and sign-off on Summer Fashion Ad Campaign.', 'warning', 'client', 0, datetime('now', '-1 day'))`, pId);
    });

    // project 3: Overdue Pending (Deadline was 2 days ago!)
    const p3Deadline = getDateOffsetString(-2);
    db.run(`
      INSERT INTO projects (projectName, clientName, colourGrading, audioMix, subtitle, formatConversion, clientSignoff, status, notes, deadline, milestones, createdAt, updatedAt)
      VALUES (
        'Sci-Fi Short Film Teaser', 
        'Disney+ Hotstar', 
        1, 0, 0, 0, 0, 
        'Pending', 
        'Colour grading completed. Audio mix delayed due to feedback lag.',
        ?,
        ?,
        datetime('now', '-4 days'),
        datetime('now', '-2 hours')
      )
    `, [p3Deadline, initialMilestones], function(err3) {
      if (err3) return console.error('Seed project 3 err:', err3);
      const pId = this.lastID;
      db.run(`INSERT INTO auditLogs (projectId, action, timestamp) VALUES (?, 'Project created', datetime('now', '-4 days'))`, pId);
      db.run(`INSERT INTO auditLogs (projectId, action, timestamp) VALUES (?, 'Completed Colour Grading', datetime('now', '-2 hours'))`, pId);

      // Seed comment
      db.run(`INSERT INTO comments (projectId, author, role, content, timestamp) VALUES (?, 'Disney Tech Op', 'client', 'We need the audio mix adjusted to match -24 LUFS standards.', datetime('now', '-1 day'))`, pId);

      // Seed notifications
      db.run(`INSERT INTO notifications (projectId, message, type, recipient, read, timestamp) VALUES (?, 'ALERT: Sci-Fi Short Film Teaser is overdue! Deadline was 2 days ago.', 'danger', 'admin', 0, datetime('now'))`, pId);
    });

    // project 4: Brand New Pending (Deadline is in 7 days)
    const p4Deadline = getDateOffsetString(7);
    db.run(`
      INSERT INTO projects (projectName, clientName, colourGrading, audioMix, subtitle, formatConversion, clientSignoff, status, notes, deadline, milestones, createdAt, updatedAt)
      VALUES (
        'DigiQuest Corporate Profile 2026', 
        'DigiQuest Promo', 
        0, 0, 0, 0, 0, 
        'Pending', 
        'Raw footage imported. Organizing timeline.',
        ?,
        ?,
        datetime('now', '-1 day'),
        datetime('now', '-1 day')
      )
    `, [p4Deadline, initialMilestones], function(err4) {
      if (err4) return console.error('Seed project 4 err:', err4);
      const pId = this.lastID;
      db.run(`INSERT INTO auditLogs (projectId, action, timestamp) VALUES (?, 'Project created', datetime('now', '-1 day'))`, pId);
    });
  });
}

module.exports = db;
