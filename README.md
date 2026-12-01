# Adhi's HRMS — Fresh company onboarding starter

This is a fresh, multi-company HRMS application starter. It does **not** contain demo companies, demo users, or pre-populated employee data.

## What happens on first use
1. Open the application.
2. Select **Create company account**.
3. Enter the company administrator's name, work email, company name and password.
4. Adhi's creates a new company workspace and first administrator account.
5. The dashboard starts empty. The administrator adds employees and begins using HR modules.

## Employee account flow
1. HR adds an employee record.
2. HR selects **Invite** for that employee.
3. The server creates a one-time invitation link, valid for 72 hours.
4. HR shares the link securely with the employee.
5. The employee opens it, chooses a password and activates their account.
6. The employee signs in to their own employee portal.

## Included foundation
- Company self-registration and sign-in
- First registered user becomes that company's administrator
- Multi-company data separation at API query level
- Password hashing with bcrypt
- Server-side session cookie
- Employee directory with empty initial state
- Employee invitation and account activation
- Leave request submission and HR approval/rejection
- Attendance check-in
- Company profile settings
- Empty module states for payroll, recruitment, documents and reports

## Run locally
Requires Node.js 20+.

```bash
npm install
```

Set a unique session secret, then run:

```bash
# macOS / Linux
SESSION_SECRET="replace-with-a-long-random-secret" npm start

# Windows PowerShell
$env:SESSION_SECRET="replace-with-a-long-random-secret"
npm start
```

Open `http://localhost:3000`.

The SQLite database `adhis.sqlite` is created automatically on first start. No seed data is inserted.

## Important production work still required
This is a functional development starter, not yet a production-certified HRMS. Before onboarding a real company or storing employee information:
- Use HTTPS and a persistent session store (not Express MemoryStore).
- Set secure secrets through deployment environment variables.
- Add CSRF protection, rate limiting, password reset, MFA and email verification.
- Add admin management, employee deactivation, invitation resend/revoke, audit logs and backup/restore.
- Add tested tenant-isolation and authorization tests for every API.
- Configure a production database (e.g. PostgreSQL), migrations and automated backups.
- Implement payroll rules for the target jurisdiction, WPS integration where applicable, payslips and statutory calculations only after legal/accounting validation.
- Add recruitment, document storage with access controls, performance, shifts, overtime, assets and advanced reports.
- Complete a privacy/security review and applicable data protection compliance review.

**Data warning:** Use fictional information only while evaluating this starter. Do not upload real employee, identity, banking, medical or payroll data until the production security and compliance work is complete.


## Important: GitHub Pages vs running HRMS

The CSS and JavaScript asset links are now relative (`./style.css`, `./app.js`) so the interface can load correctly from a GitHub Pages project URL or a subfolder.

However, GitHub Pages hosts static files only. It cannot run this project's Node.js/Express API or SQLite database. Therefore:
- Use GitHub Pages only for a static visual preview (the registration/login forms will not create real accounts there).
- To use company registration, employee records, attendance, leave, and invitations, run the app with Node.js using `npm install` and `npm start`, or deploy the Node.js server and database to a backend host.
- This is still an MVP starter, not a production-certified HRMS. Payroll, recruitment, document management, and reporting need full implementation before selling it to companies.
