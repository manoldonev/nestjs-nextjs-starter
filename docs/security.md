# Security Guidelines

**Source of Truth for:** Security requirements, validation, authentication
**Last Updated:** 2026-12-25
**Related:** [CLAUDE.md](../CLAUDE.md), [.claude/rules/api.md](../.claude/rules/api.md)

> If updating security requirements, update HERE ONLY.

---

## Critical Security Principles

### 1. NEVER Trust User Input

Every input from users, API clients, or external systems is potentially malicious. Always validate, sanitize, and verify.

### 2. Defense in Depth

Implement security at multiple layers:

- Input validation (DTOs)
- Database query parameterization
- Output encoding
- Rate limiting
- Authentication & authorization

### 3. Principle of Least Privilege

- Services access only what they need
- Users see only their own data
- Database users have minimal permissions

---

## Input Validation

### DTO Validation (MANDATORY)

**ALWAYS use DTOs with class-validator for ALL inputs:**

```typescript
// CORRECT - Comprehensive validation
export class CreateUserDto {
  @ApiProperty({ description: 'User email', example: 'user@example.com' })
  @IsEmail({}, { message: 'Must be a valid email' })
  email: string;

  @ApiProperty({ description: 'User name', minLength: 2, maxLength: 50 })
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  name: string;
}

export class GetUserParamsDto {
  @ApiProperty({ description: 'User ID', example: 'uuid-here' })
  @IsUUID(4, { message: 'User ID must be a valid UUID' })
  id: string;
}

// WRONG - No validation (security vulnerability!)
@Get(':id')
async getUser(@Param('id') id: string) {
  // Direct use of unvalidated input = security risk
}
```

### Global ValidationPipe Configuration

**Already configured in `apps/api/src/security/app-security.ts`:**

```typescript
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true, // Strip unknown properties
    forbidNonWhitelisted: true, // Reject requests with unknown properties
    transform: true, // Auto-transform to DTO instances
    transformOptions: {
      enableImplicitConversion: true, // Auto-convert types
    },
  })
);
```

---

## Validation Checklist

**For EVERY controller endpoint:**

- [ ] Create DTO for params (if any)
- [ ] Create DTO for query (if any)
- [ ] Create DTO for body (if any)
- [ ] Add `@IsUUID(4)` for all UUID fields
- [ ] Add `@IsInt()`, `@Min()`, `@Max()` for numeric ranges
- [ ] Add `@IsIn([...])` for enums
- [ ] Add `@IsBoolean()` with `@Type(() => Boolean)` for booleans
- [ ] Add `@IsDateString()` for date inputs
- [ ] Add `@IsOptional()` for optional fields
- [ ] Set default values in DTO class properties

---

## Common Attack Vectors

### SQL Injection (when using database)

Always use parameterized queries via your ORM:

```typescript
// CORRECT - Parameterized query
const user = await db.query.users.findFirst({
  where: eq(users.id, userId),
});

// WRONG - String interpolation
const user = await db.execute(`SELECT * FROM users WHERE id = '${userId}'`);
```

### XSS (Cross-Site Scripting)

- React/Next.js escapes by default
- Never use `dangerouslySetInnerHTML` with user input
- Sanitize any HTML content from external sources

### CORS

Origins come from `CORS_ORIGINS` (comma-separated). Env validation rejects a missing value or a `*` in production.

---

## Built-in Protections

| Layer         | Where                                             | What                                                                                                                                                          |
| ------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Origin lock   | `apps/api/src/security/origin-lock.middleware.ts` | In production, refuses requests without `X-Origin-Verify` = `ORIGIN_VERIFY_SECRET` (added by a Cloudflare Transform Rule). Only `/api/health/live` is exempt. |
| Rate limiting | `@nestjs/throttler` + `CloudflareThrottlerGuard`  | Per client IP (`CF-Connecting-IP` in production), `THROTTLE_LIMIT` per `THROTTLE_TTL_MS`. Cloudflare's rate limiting rule sits in front.                      |
| HTTP headers  | `helmet` (API), `next.config.ts` (web)            | HSTS, nosniff, frame denial, CSP.                                                                                                                             |
| Swagger       | `apps/api/src/security/app-security.ts`           | Off in production unless `ENABLE_SWAGGER=true`, set only behind Cloudflare Access.                                                                            |
| Database      | `packages/db/src/client.ts`                       | Verified TLS in production; the app connects as a non-owner role (see [DEPLOY.md](../DEPLOY.md) step 3).                                                      |
| CI            | `.github/workflows/`                              | Actions pinned by commit SHA, gitleaks, CodeQL (public repositories), Dependabot.                                                                             |

### Deployments

- **The switch.** The Deploy workflow builds, migrates and ships only while the repository variable `DEPLOY_ENABLED` is exactly `true`. This holds for pushes and for manual runs. Render with "After CI Checks Pass" and Vercel deploy by themselves and do not read it.
- **The API image.** The Deploy workflow builds it before the migration, in a job without a secret. A broken image stops the deploy before the database changes.
- **No shared cache.** No Deploy job with secrets restores an Actions cache or an artifact of a CI run.

---

## Authentication (Future)

When adding authentication:

1. Use established libraries (Auth.js, Passport, Clerk)
2. Hash passwords with bcrypt (cost factor 12+)
3. Use secure, httpOnly cookies for sessions
4. Implement rate limiting on auth endpoints
5. Add CSRF protection for cookie-based auth

---

## Secrets Management

- **Never** commit secrets to git
- Use `.env` files for local development
- Use environment variables in production, set only in provider secret stores (Render, GitHub Actions, Neon)
- Rotate secrets regularly
- Use different secrets per environment

---

**Last Updated:** 2026-12-25
