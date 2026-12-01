# PeoplePulse AI — HR Workspace MVP

A browser-based, human-first HR workspace prototype for HR professionals and employees.

## What makes the concept different?

PeoplePulse connects voluntary employee check-ins to supportive HR follow-ups. Rather than assigning opaque employee “risk scores”, it surfaces employee-submitted requests for a human conversation. Its local HR Copilot helps structure fair processes and communication, while Document Studio creates editable first drafts.

## MVP features

- Overview dashboard with employee, pulse and follow-up summaries
- Employee directory with search, department filtering and add-employee flow
- Voluntary team pulse form with an explicit consent checkbox
- Support prompts for “stretched” and “concerned” check-ins
- Local HR Copilot with explainable, curated guidance for common scenarios
- Document Studio for offer letters, onboarding plans, performance review summaries and meeting invitations
- Download generated drafts as `.txt`
- Export demo workspace data as JSON
- Browser `localStorage` persistence

## Run it

**No installation or server is required.**

1. Extract `peoplepulse_ai.zip`.
2. Open the extracted folder.
3. Double-click `index.html` to open it in a modern browser.

For local development, you can also run a simple static server from this folder:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Important MVP limitations

- The “AI Copilot” is a local rule-based demo assistant, not a connected large language model. It does not send data to an external AI service.
- Data is stored in the current browser profile using `localStorage`. It is not shared across users or devices and is not suitable for production employee records.
- There is no login, role-based access control, server database, encryption at rest, audit-grade logging or multi-tenant company separation.
- The sample people and pulse records are fictional.
- Documents are drafts, not legal templates. Have authorised HR/legal reviewers check them against company policy and applicable local law before use.
- Do not use pulse responses to make automated decisions about hiring, dismissal, compensation, promotion or performance.

## Suggested next production steps

1. Add secure authentication, company workspaces and role-based permissions.
2. Move data to a secure backend database with encryption, retention rules and audit logs.
3. Add consent management, access controls and employee visibility into their own records.
4. Integrate an approved LLM provider behind a server-side API, with data minimisation and clear AI disclosure.
5. Add jurisdiction-specific policy libraries and reviewed legal content.
6. Conduct privacy, security, accessibility and employment-law reviews before a pilot.

## Project structure

```text
peoplepulse_ai/
├── index.html
├── styles.css
├── app.js
└── README.md
```

Version: 1.0 — MVP prototype
