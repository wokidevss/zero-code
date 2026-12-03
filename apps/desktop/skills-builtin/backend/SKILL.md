---
name: backend
description: Building and changing servers, APIs, databases, auth, background jobs and integrations (Node, Python, Go and others). Load it before backend work so the result is correct, secure, observable and simple to run.
---

# Backend engineering

## Before you write code

1. Learn the existing shape: framework, how routes are organised, the database and ORM or query layer, migrations tool, config and env loading, auth, error format, logging, tests. Follow it.
2. Find out how to run it locally (README, `package.json`, `Makefile`, `docker-compose.yml`, `pyproject.toml`) and run it before changing anything, so you know what "working" looked like.
3. Prefer the smallest change that solves the problem. New dependencies need a reason.

## API design

- Resources are nouns, actions are HTTP methods: `GET /projects`, `POST /projects`, `PATCH /projects/:id`, `DELETE /projects/:id`.
- Status codes mean what they say: 200/201/204 success, 400 bad input, 401 not signed in, 403 not allowed, 404 not found, 409 conflict, 422 validation, 429 rate limited, 500 your bug.
- One consistent error body, for example `{ "error": { "code": "invalid_email", "message": "Email is not valid", "field": "email" } }`. Messages are safe to show users; details go to logs.
- Paginate every list (cursor-based for feeds, limit/offset is fine for admin tables). Cap page size.
- Make retried writes safe: idempotency keys for payments and other side effects, upserts where natural.
- Version or evolve compatibly: add fields, don't rename or remove them under existing clients.

## Validation and types

- Validate every input at the boundary with a schema (zod, valibot, pydantic, marshmallow, Go structs with validation). Reject unknown fields on writes.
- Parse, don't just check: after validation, the rest of the code works with typed, trusted values.
- Validate data coming back from third-party APIs too.

## Data

- Model the domain first; name tables and columns clearly; use foreign keys and NOT NULL where true.
- Every schema change is a migration, checked in, reversible where possible.
- Add indexes for the queries you actually run (filters, joins, sorts). Watch for N+1 queries: load related rows in one query.
- Wrap multi-step writes in a transaction. Keep transactions short; never call external APIs inside one.
- Store money as integer minor units or decimals, never floats. Store times in UTC with time zones.

## Auth and security

- Passwords: argon2id or bcrypt, never your own hashing. Prefer a proven auth library or provider.
- Sessions: httpOnly, Secure, SameSite cookies. JWTs only when you need them, short-lived, verified properly.
- Authorise every request on the server, per resource: "is this user allowed to touch this record?", not just "is someone signed in?".
- Parameterised queries only. No string-built SQL.
- Never log secrets, tokens, passwords or full card numbers.
- Secrets come from environment variables or a secret manager, never from the repo. Provide `.env.example` with names only.
- Lock down CORS to known origins. Protect cookie-auth forms against CSRF.
- Guard outbound requests made from user input against SSRF (block internal addresses).
- Rate-limit auth and expensive endpoints.

## Reliability

- Timeouts on every network call. Retries with backoff only for idempotent operations.
- Slow or flaky work (email, webhooks, image processing) goes to a background job with retries and a dead-letter path.
- Webhooks: verify signatures, handle duplicates, respond fast and process async.
- Health check endpoint. Graceful shutdown that finishes in-flight requests.

## Observability

- Structured logs (JSON) with a request id on every line. Log the cause of errors with context, once.
- Errors that reach the top level are reported (Sentry or similar) with the request id.
- Measure what matters: request latency, error rate, queue depth.

## Tests

- Test behaviour through the public interface: HTTP-level tests against a real test database beat mocks of the ORM.
- Cover the unhappy paths: bad input, missing auth, someone else's record, duplicate submission.
- Keep tests fast and independent; each sets up its own data.

## Verify, don't assume

1. Run the type checker, linter and test suite. Fix what you broke.
2. Start the server and exercise the endpoints you changed with real requests (curl or a small script), including an error case. Show the status codes and bodies.
3. Run new migrations up (and down, if supported) on a local database.
4. Report what you verified and anything you could not.
