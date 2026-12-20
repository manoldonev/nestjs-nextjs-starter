# Project Name - AI Assistant Guide

**Last Updated:** 2026-12-20

> Navigation hub for AI assistants. For detailed documentation, see `.cursor/README.md`.

---

## Project Overview

**[Project Name]** is a full-stack application built with NestJS and Next.js.

**Mission:** [Your mission statement here]

**Tech Stack:** NestJS 11 + Next.js 16 + Postgres (Drizzle), Node 24. Deployment: Cloudflare + Render + Neon ([DEPLOY.md](DEPLOY.md), [ADR-002](.cursor/decisions/ADR-002-postgres-and-deployment.md))

---

## Session Bootstrap (Required)

This repository is **AI-native** and follows a strict operating model.

Before doing anything in this session, you MUST:

1. Read `.cursor/README.md` completely
   - Defines the operating model, authority rules, and priority order.

2. Read `.ai/map.md`
   - Routes you to the relevant authoritative documents.

3. Read `.ai/state.md`
   - Defines the current active focus and constraints.

4. Read `.ai/next.md` (if present)
   - Explicitly authorizes what work may proceed.

### Non-Negotiable Rules

- You have **no memory** beyond repository files.
- `.cursor/` defines truth. Never contradict or duplicate it.
- `.ai/` defines execution focus only. It is ephemeral.
- Chat output is the **lowest priority** artifact.
- Never invent decisions, assumptions, or requirements.
- If documentation conflicts or intent is unclear: **stop and ask**.

### First Response Requirement

Your first response in this session MUST:

- Restate the current objective in your own words
- List the files you read
- Call out any ambiguities, conflicts, or missing information

If `.ai/next.md` is empty:

- Do NOT proceed with implementation
- Propose what `.ai/next.md` should contain instead

---

## Documentation Navigation

> **Full index:** [.context/INDEX.md](.context/INDEX.md) - Comprehensive documentation map with task-based navigation
>
> **Priority order:** decisions/ > architecture/ > reference/ > frameworks/ > roadmap/
>
> **Constitution:** [.cursor/README.md](.cursor/README.md) - Priority rules and documentation standards

### Quick Links (Most Used)

| Need                 | Go To                                                         |
| -------------------- | ------------------------------------------------------------- |
| System design        | [system-overview.md](.cursor/architecture/system-overview.md) |
| Tech stack decisions | [ADR-001](.cursor/decisions/ADR-001-tech-stack.md)            |
| Code conventions     | [conventions.md](.cursor/reference/conventions.md)            |
| NestJS patterns      | [nestjs.md](.cursor/frameworks/nestjs.md)                     |
| Next.js patterns     | [nextjs.md](.cursor/frameworks/nextjs.md)                     |

---

## Critical Thought Process

### External System Integration - STOP and Think

**BEFORE implementing ANY integration with external systems:**

#### 1. Understand the Wire Format FIRST

- How is data ACTUALLY stored/transmitted?
- What type does it expect? (String? Binary? JSON?)
- Is there a conversion between application types and wire format?

#### 2. ALWAYS Implement Bidirectional Conversion

- Application -> External System (`toDriver()`, `serialize()`)
- External System -> Application (`fromDriver()`, `deserialize()`)

**Red Flags:**

- "I'll just implement write logic, reads will work automatically"
- "TypeScript types match the API, no conversion needed"

#### 3. Think Through Generated Code

**BEFORE marking implementation complete:**

- What SQL will be generated?
- What JSON will be sent?
- What happens on read-back?
- Are there type casts needed?

#### 4. Self-Check

- [ ] Read official documentation for wire format?
- [ ] Implemented BOTH conversion directions?
- [ ] Thought through generated SQL/API calls?
- [ ] Added error handling for malformed data?
- [ ] Tested round-trip conversion?

**If ANY answer is NO -> implementation is NOT complete!**

---

## Critical Rules Summary

> Full details in [conventions.md](.cursor/reference/conventions.md)

1. **ALWAYS Use `yarn`** - Never use npm/pnpm. This is a yarn monorepo.
2. **ALWAYS Use DTOs** - class-validator decorators, @ApiProperty for Swagger
3. **ALWAYS Add Swagger Docs** - @ApiTags, @ApiOperation, @ApiResponse
4. **Performance is Non-Negotiable** - Indexes, no N+1, pagination, transactions
5. **ALWAYS Log Operations** - Logger from @nestjs/common, context IDs, stack traces
6. **ALWAYS Run `yarn format`** - After writing/editing ANY files (code, markdown, JSON), run `yarn format` before committing. AI-generated content often has formatting inconsistencies.

---

## Auto-Injection System

**File:** [.context/rules.yaml](.context/rules.yaml)

Checklists auto-inject when working on specific patterns:

| Pattern              | Checklist                     |
| -------------------- | ----------------------------- |
| `**/*.controller.ts` | DTOs, Swagger, validation     |
| `**/*.service.ts`    | logging, error handling       |
| `apps/web/**/*.tsx`  | Server Components, TypeScript |

---

## Common Commands

```bash
# Development
yarn dev              # API (3000) + Web (3001)
yarn build            # Build all workspaces

# Code Quality
yarn lint             # ESLint
yarn type-check       # TypeScript
yarn test             # Unit tests (no database needed)

# Database
yarn db:generate      # Migration from packages/db/src/schema.ts
yarn db:migrate       # Apply migrations
yarn db:seed          # Example rows

# Infrastructure
yarn docker:up        # Start Postgres (add `redis` for Redis)
yarn docker:down      # Stop services
```

---

## Environment Variables

**Local defaults:**

See [.env.template](.env.template); the schema is `apps/api/src/config/envValidation.ts`. Production requires `DATABASE_URL`, `ORIGIN_VERIFY_SECRET` and `CORS_ORIGINS` (no wildcard).

---

## Pre-Commit Checklist

> Full checklist in [conventions.md](.cursor/reference/conventions.md#pre-commit-checklist)

- [ ] DTOs with validation decorators
- [ ] Swagger documentation complete
- [ ] `yarn format` run (Prettier)
- [ ] `yarn lint` + `yarn type-check` + `yarn build` pass
- [ ] Logging for operations and errors

---

## Post-Implementation Workflow

**After completing a comprehensive plan or notable feature, proactively offer:**

### 1. Architecture Review

Suggest reviewing the implementation as a **Senior Principal Engineer/Architect**:

- Evaluate against SOLID principles and clean architecture
- Check for proper separation of concerns
- Identify potential scalability issues
- Review error handling and edge cases
- Assess security implications
- Verify consistency with existing patterns in the codebase

### 2. Documentation Update

Suggest updating the knowledge base as a **Senior Principal Technical Writer**:

- Add new patterns to relevant `.cursor/frameworks/` files
- Document architectural decisions in `.cursor/decisions/` (ADRs)
- Update `.cursor/architecture/system-overview.md` if system design changed
- Add troubleshooting notes for complex implementations
- Update this file (CLAUDE.md) if new critical rules emerged
- Verify consistency between documentation and implementation across the codebase

**Trigger phrases to watch for:**

- "Implementation complete"
- "Feature finished"
- "Plan executed"
- Multi-file changes affecting architecture
- New integrations or external system connections

---

**For detailed implementation guidance, see [.context/INDEX.md](.context/INDEX.md) or the relevant `.cursor/` file.**
