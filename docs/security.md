# Security Guidelines

**Source of Truth for:** Security requirements, validation, authentication
**Last Updated:** 2026-12-31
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

- **The switch.** The Deploy workflow builds, migrates and ships only while the repository variable `DEPLOY_ENABLED` is exactly `true`. CI calls it for a push to `main`, after green checks. It has no clock and no start by hand. The switch holds for the website on Vercel too, once the check of [DEPLOY.md](../DEPLOY.md) step 10, item 5, is set: without the last job Vercel gives no new version the domain. **Force Promote** and **Instant Rollback** in Vercel go past this check. Render with "After CI Checks Pass" does not read the switch, so keep Auto-Deploy at Render off when it has a deploy hook.
- **An old run.** Each job that changes the database or the API first asks the live API for its commit, and the last job asks too. When that commit follows the one of the run, nothing ships and the job is red. When the API does not answer, the run ships.
- **The API image.** The Deploy workflow builds it before the migration, in a job without a secret. A broken image stops the deploy before the database changes.
- **No shared cache.** No Deploy job with secrets restores an Actions cache or an artifact of a CI run.
- **No code of a package beside a secret during an install.** The migration job installs only `@starter/db`, with install scripts off. The API job installs nothing.
- **Rights and time.** Only the API job may read the deployment records. CI passes two secrets to the Deploy workflow by name, and no others. None of them is a token of Cloudflare or Vercel. No job may write. Each job has a time limit.

### The website on Vercel

- **Its own firewall.** The website is not behind Cloudflare. Vercel challenges bots, refuses AI crawlers and limits the requests per visitor ([DEPLOY.md](../DEPLOY.md) step 9, `infra/vercel/firewall.tf`).
- **Open files.** `/version.txt` and `/robots.txt` are the only addresses that pass this firewall without a challenge and without the limit. Both are static files. The version file holds the commit of the website and nothing else. `/api/health` shows the commit of the API to everybody too.
- **Variables.** Everybody can read a variable whose name starts with `NEXT_PUBLIC_`. A secret of the website gets another name, is marked **Sensitive**, and is set for **Production** only, so a preview of a pull request does not have it.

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
- Use environment variables in production, set only in provider secret stores (Render, Vercel, GitHub Actions, Neon)
- Rotate secrets regularly
- Use different secrets per environment

### Terraform

The settings of Cloudflare and Vercel can be kept in `infra/cloudflare` and `infra/vercel` ([DEPLOY.md](../DEPLOY.md) step 13, optional). Only you, the operator, run Terraform, on your own machine. No agent and no CI job gets a token of this table or the state.

| Token or key           | Rights                                                                                                        | Where it lives                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Cloudflare read token  | Zone: `DNS`, `Zone Settings`, `Zone WAF`, `Transform Rules`, all Read; 1 zone                                 | Password manager; one terminal; 1 year     |
| Cloudflare edit token  | The same four as Edit; 1 zone. Made only for a real change                                                    | Password manager; one terminal; short date |
| Vercel token           | The team with all its projects: Vercel has no smaller one that Terraform can use. Made only for a real change | Password manager; one terminal; short date |
| R2 key of the state    | Object Read & Write on the state bucket only, in the second account                                           | Password manager; one terminal             |
| Origin secret (a copy) | The value of `X-Origin-Verify`                                                                                | The macOS Keychain; one terminal           |

- **The states** are `cloudflare/terraform.tfstate` and `vercel/terraform.tfstate` in a private R2 bucket with locking and no public access. The bucket is alone in a second Cloudflare account. It is named in `infra/cloudflare/backend.hcl`. The first state holds the origin secret in clear text, so only the operator may have access to that account. R2 keeps no old versions.
- **An R2 bucket is readable by any token that may edit Workers in its account.** The token publishes a Worker that is bound to the bucket, and the Worker reads, changes or deletes the files. No R2 right is needed. Cloudflare documents this: "you do not need separate permissions on the bound resources to deploy the Worker" ([Workers authorization](https://developers.cloudflare.com/workers/authorization/workers/)). So the bucket stays alone in its account, and no token for Workers is made there.
- **The secret in the files.** The provider does not mark the header value as secret. So `origin-verify.tf` takes it from a sensitive variable, which the value reaches through `TF_VAR_origin_verify_secret`. A file that Terraform generates for this rule would hold the value in clear text, and gitleaks does not find it. `terraform show -json`, `terraform state pull` and `TF_LOG` can print it too.
- **Never in git:** the state and its backup, saved plans, generated files, `*.auto.tfvars` and `.terraform/`. Ignore rules cover them, and `yarn test` fails for a tracked one. `terraform.tfvars` and `backend.hcl` are committed and hold no secret. In a public repository they do show the ids of the zone and of the second account, and the Render address of the API; the origin lock refuses direct requests to it.
- **CI** checks only the format and the validity of the files, in a pinned image, with no token and no state. A pull request that changes nothing in `infra/` skips it.

---

**Last Updated:** 2026-12-31
