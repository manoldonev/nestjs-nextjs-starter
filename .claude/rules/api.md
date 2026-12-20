---
paths:
  - 'apps/api/**'
---

# API (NestJS)

- Every route input goes through a DTO in the module's `dto/` folder: `@Param()`, `@Query()` and `@Body()` take a DTO class, never a raw string or object. The global `ValidationPipe` rejects unknown fields.
- Validate every DTO field with class-validator (`@IsUUID(4)`, `@IsInt` with `@Min`/`@Max`, `@IsIn([...])` for enums, `@IsOptional` for optional fields) and document it with `@ApiProperty`. Put defaults on the class property.
- Document each controller with `@ApiTags`, each route with `@ApiOperation` and an `@ApiResponse` per status it returns.
- Throw Nest's typed exceptions (`NotFoundException`, `BadRequestException`, `ConflictException`). Wrap calls to external systems and log the failure before rethrowing.
- Services log with `new Logger(ClassName.name)`: the operation, the id it produced, and the stack on failure. Never log secrets or request bodies.
- A module is `<name>.module.ts`, `<name>.controller.ts`, `<name>.service.ts` and `dto/`. Register it in `app.module.ts`. `notes/` is the worked example.
- Read configuration through `AppConfigService`, never `process.env`. A new variable goes in `config/envValidation.ts` and `.env.template`.
- Database access goes through the injected Drizzle client from `packages/db`. Paginate lists, add an index for every filter and sort column, never query inside a loop (no N+1), and use a transaction for multi-step writes.
- Code that talks to an external system reads back what it writes: check the wire format and test the round trip, not only the write.
