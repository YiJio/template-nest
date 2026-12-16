# PROJECT NAME
(more shield badges here for completion of projects for the most part)

## Overview

## Pick Up Where You Left Off

```bash
npm install
npm run dev      # http://localhost:5000/api, docs at /api/docs
npm test
```

* **Status:**
* **Next steps:**
* **Known problems:**
* **Env values live in:** (password manager / host dashboard / ...)

## Utilization
(mostly explaining the package.json as well)

* Framework: NestJS 12 (ES modules, TypeScript)
* Notable libraries used
  * class-validator - DTO validation
  * @nestjs/swagger - API docs
  * argon2 + jose - password hashing and tokens
  * ...
* Services
  * ? - database
  * ? - storage
  * ...
* Deployment:

## Scripts

| Command | Does |
| ------- | ---- |
| `npm run dev` | Server with auto-restart |
| `npm run build` | Compile to `dist/` |
| `npm start` | Run the build |
| `npm test` | End-to-end tests on the in-memory database |
| `npm run typecheck` | Type check |
| `npm run lint` | oxlint |

## Database

Set `DB_DRIVER` in `.env`: `memory` (default, no setup, data lost on restart), `mongodb` (`MONGO_URI`), or `mysql` (`MYSQL_URL`, tables created from `src/db/mysql/schema.sql`).

Only `memory` is covered by the tests. Run through signup and CRUD once against a real database before relying on it.

## Authentication

Each file in `src/auth/methods/` is one method and is loaded automatically. **Delete the file to remove the method.** After deleting, run `npm run build` again.

| File | Method | Needs | Package to uninstall with it |
| ---- | ------ | ----- | ---------------------------- |
| `password.auth.ts` | Email + password (argon2id) | - | `argon2` |
| `magic-link.auth.ts` | Emailed sign-in link | provider in `lib/mailer.service.ts` | - |
| `google.auth.ts` | Google sign-in | `GOOGLE_CLIENT_ID` | - |
| `wechat.auth.ts` | WeChat login (Mini Program and mobile app) | `WECHAT_MINI_APPID` + `_SECRET`, or `WECHAT_APP_ID` + `_SECRET` | - (also `lib/wechat.ts`) |
| `passkey.auth.ts` | Passkeys (WebAuthn) | correct `CLIENT_URL` | `@simplewebauthn/server` |
| `totp.auth.ts` | Two-factor codes | - | `otpauth` |
| `api-key.auth.ts` | `x-api-key` for scripts | - | - |

Protect a route with `@Protected()`, or `@ProtectedBySession()` for account settings. Read the user with `@CurrentUser()`.

Browsers get `httpOnly` cookies; mobile apps and mini programs send `x-token-transport: body` and use `Authorization: Bearer`. Before production set `JWT_SECRET` and connect an email provider.

## Linking Sign-in Methods

One person can have several ways to sign in, all opening the same account.

| Call (signed in) | Does |
| ---------------- | ---- |
| `POST /api/auth/wechat/mini/link` `{ code }` | Bind WeChat from a Mini Program (`/wechat/app/link` from a mobile app) |
| `POST /api/auth/google/link` `{ idToken }` | Bind Google |
| `POST /api/auth/password/link` `{ email, password }` | Add a password to a WeChat or Google account |
| `GET /api/auth/identities` | List linked accounts |
| `DELETE /api/auth/identities/:provider` | Unlink `wechat` or `google`, unless it is the only way in |
| `DELETE /api/auth/me` `{ password, code }` | Delete the account and its data |

* A WeChat or Google account that already belongs to someone else is never moved (409). The person signs out and signs in with it instead. Accounts are not merged.
* Signing in with an unknown WeChat **creates a new account**. To bind it to an existing one, sign in the other way first, then link.
* An email added with `password/link` is unverified. If someone later proves they own that email (email link or Google), the earlier password and linked accounts are removed.
* WeChat login shares one account across your Mini Program and mobile app only when both are bound on [open.weixin.qq.com](https://open.weixin.qq.com) (that provides the `unionid`).
* `password` is required to delete an account that has one; `code` when two-factor is on. Add your own collections to `deleteAccount()` in `auth/users.service.ts`.

## API Docs

Open `/api/docs`, or `/api/openapi.json`. The `@nestjs/swagger` compiler plugin reads your DTO classes, so most properties document themselves. Add `@ApiTags` to controllers and `@ApiOperation({ summary })` to routes. Off in production unless `ENABLE_DOCS=true`.

## Project Structure

```text
src/
├── main.ts, app.setup.ts, app.module.ts
├── config/        # env.ts
├── common/        # error filter, origin check
├── auth/          # guard, session, tokens, users, methods/*.auth.ts
├── db/            # database.service.ts + memory/, mongodb/, mysql/
├── item/          # sample CRUD: module, controller, service, dto/
├── user/
├── lib/           # mailer, cloudinary, imagekit
└── utils/         # *.util.ts
test/              # *.e2e-spec.ts
```

## Conventions

* Files: kebab-case with a role suffix: `item.service.ts`, `create-item.dto.ts`, `password.auth.ts`
* Folders: singular, one per feature (`item/`, `user/`)
* Classes: `PascalCase`; methods and variables: `camelCase`
* Relative imports end in `.js`, even from `.ts` files (ES modules)
* Errors: throw Nest's `HttpException` classes; responses are `{ error }`

---

# Template Guide
_Delete this section once the project is set up._

## New Project Setup

1. Edit `package.json` **before** installing.
2. Remove what you don't need (checklist below).
3. `npm install`, `npm test`, then `npm run dev`.
4. In `.gitignore`, uncomment `.env*` **before the first commit**, then check that `git check-ignore .env` prints `.env`.

## Trimming Checklist

- [ ] Auth methods (table above)
- [ ] `src/db/mongodb/` + `mongoose`, or `src/db/mysql/` + `mysql2` (for MySQL also remove `assets` in `nest-cli.json`)
- [ ] `lib/cloudinary.ts` + `cloudinary`, `lib/imagekit.ts` + `@imagekit/nodejs`
- [ ] Sample `item/` module (and its line in `app.module.ts`)
- [ ] `notes.txt`

**New resource:** `npx nest g resource name`, then add its repository in `db/database.service.ts` and a model or table.

## Changelog
See [CHANGELOG.md](CHANGELOG.md).
