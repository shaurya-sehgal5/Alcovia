
# Alcovia Tool Layer API

An HTTP-based tool layer for Alcovia's AI assistant, built with Node.js, Express and JSON-based storage. It exposes eight tools for teens, parents and coaches, with server-side access control and validation.

## Tech Stack

- Node.js (ES Modules)
- Express 5
- Zod for request validation
- Jest and Supertest for automated testing
- JSON files for data persistence

## Project Structure

```text
solution/
├── src/
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   ├── tools/
│   ├── app.js
│   └── server.js
├── storage/
├── tests/
│   └── tools.test.js
├── actions_log.jsonl
├── package.json
└── README.md

data/
├── students.json
├── parents.json
├── coaches.json
├── roadmaps.json
├── sessions.json
├── progress_logs.json
├── faqs.json
├── meta.json
└── sample_calls.json
```

## Setup and Run

Requirements: Node.js and npm.

From the `solution` directory:

```bash
npm install
npm start
```

The server starts at:

```text
http://localhost:3000
```

Available endpoints:

| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Service health check |
| GET | `/tools` | List all eight tools and their argument schemas |
| POST | `/tools/:tool_name` | Execute a tool |
| POST | `/reset` | Restore original data and clear action logs |

## Available Tools

1. `list_students` — Lists students accessible to the caller.
2. `get_roadmap` — Retrieves a student's roadmap.
3. `list_sessions` — Retrieves upcoming or past sessions.
4. `get_progress` — Retrieves progress entries within an optional date range.
5. `search_faqs` — Searches relevant program FAQs.
6. `reschedule_session` — Reschedules an eligible session.
7. `escalate_to_coach` — Creates an escalation task for the assigned coach.
8. `log_feedback` — Records feedback from a teen or parent.

Example request:

```json
{
  "caller_id": "P007",
  "role": "parent",
  "args": {
    "student_id": "ST012",
    "status": "upcoming"
  }
}
```

Successful responses use `{ "ok": true, "data": {} }`. Errors use `{ "ok": false, "error": { "code": "...", "message": "..." } }`.

## Data Findings and Design Decisions

- The supplied dataset contains students, parents, coaches, roadmaps, sessions, progress logs and FAQs.
- Some progress dates use different formats, so date handling must account for both ISO dates and `DD/MM/YYYY`.
- `meta.json` provides the authoritative current date and time. Business date and time decisions use this value instead of the system clock.
- The latest rescheduling policy in the FAQ data is used when policies conflict.
- Duplicate session identifiers are treated as ambiguous rather than selecting an arbitrary session.
- Upcoming sessions do not expose session summaries, and internal session notes are never returned.
- Internal FAQs are restricted to coaches.
- Student access is checked against the caller's authenticated role and relationships before returning data or performing actions.
- Rescheduling validates session eligibility, notice requirements, scheduling restrictions and availability.
- Successful actions are appended to `actions_log.jsonl`, and updated data is available to subsequent calls.
- `/reset` restores the original supplied dataset and clears the action log.

## Testing

Run the automated test suite:

```bash
npm test
```

The test suite uses Jest and Supertest to verify API endpoints, tool definitions, role-based access, read operations, action operations and reset behaviour.

