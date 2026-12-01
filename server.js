const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const path = require('path');

const app = express();
const db = new Database(process.env.DB_FILE || 'adhis.sqlite');
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || 'replace-this-with-a-long-random-secret-before-deployment';

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS companies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  industry TEXT,
  email TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','employee')),
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS employees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  employee_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  work_email TEXT NOT NULL,
  department TEXT,
  job_title TEXT,
  phone TEXT,
  location TEXT,
  employment_type TEXT DEFAULT 'Full-time',
  joining_date TEXT,
  status TEXT NOT NULL DEFAULT 'Active',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(company_id, employee_code),
  UNIQUE(company_id, work_email)
);
CREATE TABLE IF NOT EXISTS leave_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'Pending',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  attendance_date TEXT NOT NULL,
  check_in TEXT,
  check_out TEXT,
  status TEXT NOT NULL DEFAULT 'Present',
  UNIQUE(employee_id, attendance_date)
);
CREATE TABLE IF NOT EXISTS invitations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  accepted_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({limit:'1mb'}));
app.use(express.urlencoded({extended:false}));
app.use(session({
  name:'adhis.sid', secret:SESSION_SECRET, resave:false, saveUninitialized:false,
  cookie:{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',maxAge:8*60*60*1000}
}));
app.use(express.static(path.join(__dirname,'public')));

const clean = s => String(s || '').trim();
const emailOK = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const currentUser = req => req.session.user || null;
function auth(req,res,next){ if(!currentUser(req)) return res.status(401).json({error:'Please sign in.'}); next(); }
function admin(req,res,next){ if(!currentUser(req)) return res.status(401).json({error:'Please sign in.'}); if(req.session.user.role!=='admin') return res.status(403).json({error:'HR administrator access required.'}); next(); }
function company(req){return req.session.user.companyId;}
function publicUser(u){return {id:u.id,name:u.name,email:u.email,role:u.role,companyId:u.company_id};}

app.post('/api/auth/register', (req,res)=>{
  const name=clean(req.body.name), email=clean(req.body.email).toLowerCase(), password=String(req.body.password||'');
  const companyName=clean(req.body.companyName), industry=clean(req.body.industry), phone=clean(req.body.phone);
  if(!name||!emailOK(email)||password.length<10||!companyName) return res.status(400).json({error:'Enter your name, valid email, company name and a password of at least 10 characters.'});
  if(db.prepare('SELECT id FROM users WHERE email=?').get(email)) return res.status(409).json({error:'An account with this email already exists.'});
  const create=db.transaction(()=>{
    const c=db.prepare('INSERT INTO companies(name,industry,email,phone) VALUES(?,?,?,?)').run(companyName,industry,email,phone);
    const hash=bcrypt.hashSync(password,12);
    const u=db.prepare("INSERT INTO users(company_id,name,email,password_hash,role) VALUES(?,?,?,?, 'admin')").run(c.lastInsertRowid,name,email,hash);
    return {companyId:c.lastInsertRowid,userId:u.lastInsertRowid};
  });
  const ids=create();
  req.session.user={id:ids.userId,companyId:ids.companyId,name,email,role:'admin'};
  res.json({user:req.session.user,company:{id:ids.companyId,name:companyName}});
});
app.post('/api/auth/login',(req,res)=>{
  const email=clean(req.body.email).toLowerCase(), password=String(req.body.password||'');
  const u=db.prepare('SELECT * FROM users WHERE email=? AND status="active"').get(email);
  if(!u||!bcrypt.compareSync(password,u.password_hash)) return res.status(401).json({error:'Email or password is incorrect.'});
  req.session.user={id:u.id,companyId:u.company_id,name:u.name,email:u.email,role:u.role};
  res.json({user:req.session.user});
});
app.post('/api/auth/logout',(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get('/api/me',auth,(req,res)=>{
  const u=currentUser(req);
  const c=db.prepare('SELECT id,name,industry,email,phone,address FROM companies WHERE id=?').get(u.companyId);
  const employee=db.prepare('SELECT id,employee_code,full_name,work_email,department,job_title,phone,location,employment_type,joining_date,status FROM employees WHERE user_id=? AND company_id=?').get(u.id,u.companyId)||null;
  res.json({user:u,company:c,employee});
});
app.put('/api/company',admin,(req,res)=>{
  const name=clean(req.body.name); if(!name) return res.status(400).json({error:'Company name is required.'});
  db.prepare('UPDATE companies SET name=?,industry=?,phone=?,address=? WHERE id=?').run(name,clean(req.body.industry),clean(req.body.phone),clean(req.body.address),company());
  res.json({ok:true});
});
app.get('/api/dashboard',auth,(req,res)=>{
  const cid=company(), role=currentUser(req).role;
  let employeeFilter='', params=[cid];
  if(role==='employee'){employeeFilter=' AND user_id=?';params.push(currentUser(req).id);}
  const total=db.prepare('SELECT COUNT(*) n FROM employees WHERE company_id=?'+employeeFilter).get(...params).n;
  const pending=db.prepare("SELECT COUNT(*) n FROM leave_requests WHERE company_id=? AND status='Pending'").get(cid).n;
  const today=new Date().toISOString().slice(0,10);
  const present=db.prepare("SELECT COUNT(*) n FROM attendance WHERE company_id=? AND attendance_date=? AND status='Present'").get(cid,today).n;
  res.json({employees:total,pendingLeaves:pending,presentToday:present});
});
app.get('/api/employees',auth,(req,res)=>{
  const u=currentUser(req);
  const rows=u.role==='admin'
    ? db.prepare('SELECT id,employee_code,full_name,work_email,department,job_title,phone,location,employment_type,joining_date,status FROM employees WHERE company_id=? ORDER BY id DESC').all(company())
    : db.prepare('SELECT id,employee_code,full_name,work_email,department,job_title,phone,location,employment_type,joining_date,status FROM employees WHERE company_id=? AND user_id=?').all(company(),u.id);
  res.json(rows);
});
app.post('/api/employees',admin,(req,res)=>{
  const b=req.body, name=clean(b.fullName), email=clean(b.workEmail).toLowerCase(), code=clean(b.employeeCode);
  if(!name||!emailOK(email)||!code) return res.status(400).json({error:'Full name, valid work email and employee code are required.'});
  try{
    const r=db.prepare(`INSERT INTO employees(company_id,employee_code,full_name,work_email,department,job_title,phone,location,employment_type,joining_date)
      VALUES(?,?,?,?,?,?,?,?,?,?)`).run(company(),code,name,email,clean(b.department),clean(b.jobTitle),clean(b.phone),clean(b.location),clean(b.employmentType)||'Full-time',clean(b.joiningDate)||null);
    res.status(201).json({id:r.lastInsertRowid});
  }catch(e){res.status(409).json({error:'Employee code or work email already exists in this company.'});}
});
app.patch('/api/employees/:id',admin,(req,res)=>{
  const b=req.body, id=Number(req.params.id);
  const exists=db.prepare('SELECT id FROM employees WHERE id=? AND company_id=?').get(id,company());
  if(!exists)return res.status(404).json({error:'Employee not found.'});
  db.prepare('UPDATE employees SET department=?,job_title=?,phone=?,location=?,employment_type=?,status=? WHERE id=? AND company_id=?')
    .run(clean(b.department),clean(b.jobTitle),clean(b.phone),clean(b.location),clean(b.employmentType),clean(b.status),id,company());
  res.json({ok:true});
});
app.get('/api/leave',auth,(req,res)=>{
  const u=currentUser(req);
  const rows=u.role==='admin'
    ? db.prepare(`SELECT l.*,e.full_name,e.employee_code FROM leave_requests l JOIN employees e ON e.id=l.employee_id WHERE l.company_id=? ORDER BY l.id DESC`).all(company())
    : db.prepare(`SELECT l.*,e.full_name,e.employee_code FROM leave_requests l JOIN employees e ON e.id=l.employee_id WHERE l.company_id=? AND e.user_id=? ORDER BY l.id DESC`).all(company(),u.id);
  res.json(rows);
});
app.post('/api/leave',auth,(req,res)=>{
  const b=req.body; let emp;
  if(currentUser(req).role==='employee') emp=db.prepare('SELECT id FROM employees WHERE company_id=? AND user_id=?').get(company(),currentUser(req).id);
  else emp=db.prepare('SELECT id FROM employees WHERE company_id=? AND id=?').get(company(),Number(b.employeeId));
  if(!emp)return res.status(400).json({error:'Employee profile is not linked to this account.'});
  if(!b.leaveType||!b.startDate||!b.endDate||b.endDate<b.startDate)return res.status(400).json({error:'Enter a leave type and valid dates.'});
  const r=db.prepare('INSERT INTO leave_requests(company_id,employee_id,leave_type,start_date,end_date,reason) VALUES(?,?,?,?,?,?)').run(company(),emp.id,clean(b.leaveType),b.startDate,b.endDate,clean(b.reason));
  res.status(201).json({id:r.lastInsertRowid});
});
app.patch('/api/leave/:id',(req,res,next)=>{if(!currentUser(req))return res.status(401).json({error:'Please sign in.'});if(currentUser(req).role!=='admin')return res.status(403).json({error:'HR administrator access required.'});next()},(req,res)=>{
  const status=clean(req.body.status);
  if(!['Approved','Rejected'].includes(status))return res.status(400).json({error:'Invalid leave status.'});
  const r=db.prepare("UPDATE leave_requests SET status=? WHERE id=? AND company_id=? AND status='Pending'").run(status,Number(req.params.id),company());
  if(!r.changes)return res.status(404).json({error:'Pending request not found.'});
  res.json({ok:true});
});
app.get('/api/attendance',auth,(req,res)=>{
  const u=currentUser(req),date=clean(req.query.date)||new Date().toISOString().slice(0,10);
  const rows=u.role==='admin'
    ?db.prepare('SELECT a.*,e.full_name,e.employee_code FROM attendance a JOIN employees e ON e.id=a.employee_id WHERE a.company_id=? AND a.attendance_date=? ORDER BY e.full_name').all(company(),date)
    :db.prepare('SELECT a.*,e.full_name,e.employee_code FROM attendance a JOIN employees e ON e.id=a.employee_id WHERE a.company_id=? AND e.user_id=? AND a.attendance_date=?').all(company(),u.id,date);
  res.json(rows);
});
app.post('/api/attendance/check-in',auth,(req,res)=>{
  const u=currentUser(req),emp=u.role==='employee'?db.prepare('SELECT id FROM employees WHERE company_id=? AND user_id=?').get(company(),u.id):db.prepare('SELECT id FROM employees WHERE company_id=? AND id=?').get(company(),Number(req.body.employeeId));
  if(!emp)return res.status(400).json({error:'Employee profile is not linked to this account.'});
  const date=new Date().toISOString().slice(0,10),time=new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
  try{db.prepare("INSERT INTO attendance(company_id,employee_id,attendance_date,check_in,status) VALUES(?,?,?,?, 'Present')").run(company(),emp.id,date,time);res.status(201).json({ok:true});}
  catch(e){res.status(409).json({error:'Attendance has already been recorded for today.'});}
});
app.post('/api/invitations',admin,(req,res)=>{
  const crypto=require('crypto'), email=clean(req.body.email).toLowerCase(), employeeId=Number(req.body.employeeId);
  const emp=db.prepare('SELECT * FROM employees WHERE id=? AND company_id=?').get(employeeId,company());
  if(!emp||email!==emp.work_email)return res.status(400).json({error:'Choose an employee and use their work email.'});
  const token=crypto.randomBytes(32).toString('hex'), hash=crypto.createHash('sha256').update(token).digest('hex');
  const expires=new Date(Date.now()+72*60*60*1000).toISOString();
  db.prepare('INSERT INTO invitations(company_id,employee_id,email,token_hash,expires_at) VALUES(?,?,?,?,?)').run(company(),employeeId,email,hash,expires);
  res.json({inviteUrl:`${req.protocol}://${req.get('host')}/accept-invite.html?token=${token}`});
});
app.post('/api/invitations/accept',(req,res)=>{
  const crypto=require('crypto'), token=clean(req.body.token), name=clean(req.body.name), password=String(req.body.password||'');
  if(password.length<10||!name)return res.status(400).json({error:'Enter your name and a password of at least 10 characters.'});
  const hash=crypto.createHash('sha256').update(token).digest('hex');
  const inv=db.prepare('SELECT * FROM invitations WHERE token_hash=? AND accepted_at IS NULL AND expires_at>?').get(hash,new Date().toISOString());
  if(!inv)return res.status(400).json({error:'Invitation is invalid or has expired.'});
  if(db.prepare('SELECT id FROM users WHERE email=?').get(inv.email))return res.status(409).json({error:'An account already exists for this email.'});
  const emp=db.prepare('SELECT full_name FROM employees WHERE id=? AND company_id=?').get(inv.employee_id,inv.company_id);
  const userId=db.prepare("INSERT INTO users(company_id,name,email,password_hash,role) VALUES(?,?,?,?,'employee')").run(inv.company_id,name,inv.email,bcrypt.hashSync(password,12)).lastInsertRowid;
  db.prepare('UPDATE employees SET user_id=? WHERE id=? AND company_id=?').run(userId,inv.employee_id,inv.company_id);
  db.prepare('UPDATE invitations SET accepted_at=CURRENT_TIMESTAMP WHERE id=?').run(inv.id);
  req.session.user={id:userId,companyId:inv.company_id,name,email:inv.email,role:'employee'};
  res.json({ok:true});
});

app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));
app.listen(PORT,()=>console.log(`Adhi's HRMS listening on http://localhost:${PORT}`));
