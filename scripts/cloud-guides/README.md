# Re-running the cloud guides

The cloud guides show real output from `evnx auth`, `vault` and `cloud`. This folder runs every
one of those commands again, against a **local** evnx-server, and writes what evnx printed.
Use it when a new evnx version comes out.

```bash
# 1. evnx-server, from its repository, with Postgres and Valkey running. Emails go to the log.
EMAIL_TRANSPORT=log AUTH_ME_SESSION_ONLY=true cargo run > /tmp/evnx-server.log 2>&1

# 2. the capture (Python 3, no packages)
EVNX_BIN=../evnx/target/release/evnx pnpm cloud:capture --server-log /tmp/evnx-server.log
```

Transcripts land in `/tmp/cloud-guides/*.md`, one per page, and it takes about three minutes.
Each command has an expected exit code. A command that exits differently is marked
`UNEXPECTED` and listed at the end, and the script exits `1`: start with those, then compare the
transcripts with the guides.

| Page | Guides |
|---|---|
| `auth` | commands/auth |
| `vault` | commands/vault, use-cases/sharing-a-vault-with-a-teammate |
| `cloud` | commands/cloud, getting-started/cloud-sync-quickstart |
| `ci-tokens` | integrations/ci-cd-cloud-tokens |
| `several-vaults` | the blog post one-vault-to-many-evnx-cloud |
| `round-trip` | reference/verifying-the-round-trip |
| `sharing` | reference/how-vault-sharing-works |

`--only auth,vault` runs some of them.

- It refuses any server that is not on this machine, because it registers accounts.
- It uses fixed addresses (`you@example.com`, `aj@example.test` and so on), so a second run needs
  those accounts gone. With the development database:
  `delete from vaults where owner_id in (select id from users where email ~ '@example\.(com|org|net|dev|test)$'); delete from users where email ~ '@example\.(com|org|net|dev|test)$';`
  and `FLUSHDB` in Valkey for the sign-in limits.
- Tokens, key bundles, folders and the server address are replaced before anything is written.
- Not covered: the server going away while `cloud watch` runs, `logout` offline, the
  30-sign-ins limit, and the organisation pages (`commands/org`, `reference/after-you-subscribe`).
