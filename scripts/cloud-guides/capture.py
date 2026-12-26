#!/usr/bin/env python3
"""Capture the output that the cloud guides show, from a real evnx and a real (local) server.

    python3 scripts/cloud-guides/capture.py --server-log /tmp/evnx-server.log --out /tmp/cloud-guides

See README.md in this folder.
"""
import argparse, os, re, shutil, subprocess, sys, threading, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import Harness, User, totp

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--evnx", default=os.environ.get("EVNX_BIN") or shutil.which("evnx"))
ap.add_argument("--server", default="http://127.0.0.1:18080")
ap.add_argument("--server-log", required=True, help="file the server logs to (it prints emails there)")
ap.add_argument("--out", default="/tmp/cloud-guides")
ap.add_argument("--work", default="/tmp/cloud-guides-work")
ap.add_argument("--only", help="comma-separated pages, for example auth,vault")
args = ap.parse_args()
h = Harness(args.evnx, args.server, args.server_log, args.work, args.out)
PAGES = {}


def page(fn):
    PAGES[fn.__name__.replace("_", "-")] = fn
    return fn


ENV = "DATABASE_URL=postgres://app:pw@db/app\nAWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYzzzzzzzzzz\nSTRIPE_SECRET_KEY=sk_test_madeUpForTheDocs0000\nPORT=8080\n"


@page
def auth():
    you = User(h, "you", "you@example.com")
    r = h.run
    h.section("Registering")
    r(you, "evnx auth register --email you@example.com", answers=[("aster password", you.password), ("onfirm", you.password)])
    h.section("Signed in, email not verified yet")
    r(you, "evnx auth login --email you@example.com", answers=[("aster password", you.password)])
    r(you, "evnx vault create my-api --environment production --password-stdin", stdin=you.pw, expect=11)
    r(you, "evnx auth status")
    r(you, "evnx auth resend-verification")
    h.open_verification_link(you.email)
    r(you, "evnx auth resend-verification")
    h.section("The same session, after the link was opened")
    r(you, "evnx vault create my-api --environment production --password-stdin", stdin=you.pw)
    r(you, "evnx auth status")
    h.section("No terminal")
    r(you, "evnx auth login", stdin="", expect=2)
    h.section("--check")
    r(you, "evnx auth status --check")
    r(you, "evnx auth status --check --json")
    r(you, "evnx auth status --check -q")
    nobody = User(h, "nobody", "nobody@example.com")
    r(nobody, "evnx auth status --check", expect=10)
    r(nobody, "evnx auth status --check --json", expect=10)
    r(nobody, "evnx auth status")
    r(nobody, "evnx auth logout")
    r(nobody, "evnx auth resend-verification", expect=10)

    h.section("API tokens")
    r(you, "evnx auth token create ci-deploy", expect=2)
    r(you, "evnx auth token create ci-deploy --vault my-api/production --all-vaults", expect=2)
    r(you, "evnx auth token create ci-deploy --scope read --vault my-api/production")
    r(you, "evnx auth token list")
    r(you, "evnx auth token create everything --all-vaults --no-expiry --no-key-bundle")
    h.section("The plan's limit")
    r(you, "evnx auth token create third --all-vaults", expect=12)
    r(you, "evnx auth token revoke everything", stdin="", expect=4)
    r(you, "evnx auth token revoke everything", answers=[("[y/N]", "n")], expect=4)
    r(you, "evnx auth token revoke everything -y")
    r(you, "evnx auth token create json-token --all-vaults --json")
    r(you, "evnx auth token revoke json-token -y", show=False)
    r(you, "evnx auth token create ci-deploy --scope read --vault my-api/production --format text", expect=2)
    r(you, "evnx auth token create quiet --scope read --vault my-api/production -q > ../token; wc -l < ../token")
    r(you, "evnx auth token create to-file --vault my-api/production -o ../token2", expect=12)
    token = (you.home / "token").read_text().strip()
    r(you, "evnx auth key-bundle")
    r(you, "evnx auth key-bundle -q > ../bundle; wc -l < ../bundle")
    r(you, "evnx auth key-bundle --json")
    bundle = (you.home / "bundle").read_text().strip()
    vid = you.vault_id("my-api/production")
    ci = User(h, "ci", "the CI job")
    T = {"EVNX_TOKEN": token}
    h.section("evnx auth status with a token")
    r(ci, "evnx auth status", env=T)
    r(ci, "evnx auth status", env={**T, "EVNX_KEY_BUNDLE": bundle})
    r(ci, "evnx auth key-bundle", env=T, expect=2)
    r(ci, "evnx auth token create another --all-vaults", env=T, expect=2)
    r(ci, "evnx auth resend-verification", env=T, expect=2)
    h.section("A token that was revoked")
    r(you, "evnx auth token revoke quiet -y")
    r(ci, f"evnx cloud history --vault {vid}", env=T, expect=10)
    r(ci, "evnx auth status", env=T)

    h.section("Sessions and devices")
    second = you.folder("second-machine")
    r(you, "evnx auth login --email you@example.com --password-stdin", stdin=you.pw, env={"EVNX_CONFIG_DIR": str(second)}, show=False)
    r(you, "evnx auth sessions list")
    r(you, "evnx auth sessions list --json")
    r(you, "evnx auth sessions revoke-others", stdin="", expect=4)
    r(you, "evnx auth sessions revoke-others -y")
    r(you, "evnx vault list", env={"EVNX_CONFIG_DIR": str(second)}, expect=10)
    r(you, "evnx auth devices list")

    h.section("Two-factor authentication")
    box = {}

    def code(buf):
        plain = re.sub(r"\x1b\[[0-9;]*m", "", buf)
        box["secret"] = re.findall(r"^ +((?:[A-Z2-7]{4} )+[A-Z2-7]{4})\s*$", plain, re.M)[-1].replace(" ", "")
        return totp(box["secret"])

    r(you, "evnx auth totp enable", answers=[("Code from your authenticator", code)])
    r(you, "evnx auth status")
    r(you, "evnx auth logout")
    r(you, "evnx auth login --email you@example.com", answers=[("aster password", you.password), ("ode", lambda b: totp(box["secret"], 1))])
    time.sleep(31)
    r(you, "evnx auth totp disable", answers=[("ode", lambda b: totp(box["secret"], 1))])

    h.section("Signing out while the server cannot be reached")
    r(you, "evnx auth logout --server http://127.0.0.1:9", expect=0)
    r(you, "evnx auth login --email you@example.com --password-stdin", stdin=you.pw)
    r(you, "evnx auth download-data")
    r(you, "ls -l evnx-account-data-*.json")
    h.section("Five wrong passwords")
    for _ in range(5):
        r(you, "evnx auth login --email you@example.com --password-stdin", stdin="not it\n", expect=10, show=_ == 0)
    r(you, "evnx auth login --email you@example.com --password-stdin", stdin=you.pw, expect=14)


@page
def vault():
    r = h.run
    you = User(h, "vyou", "you@example.org").join()
    alice = User(h, "valice", "alice@example.org").join()
    bob = User(h, "vbob", "bob@example.org").join()
    (you.dir / ".env").write_text(ENV)
    h.section("Create")
    r(you, "evnx vault create My-Api --environment production", expect=2)
    r(you, "evnx vault create my-api --environment production --password-stdin", stdin="a typo\n", expect=2)
    r(you, "evnx vault create my-api --environment production", answers=[("aster password", you.password)])
    r(you, "evnx vault create my-api -e production", expect=2)
    r(you, "evnx cloud push --vault my-api/production --env .env --password-stdin", stdin=you.pw)
    r(you, "evnx vault list")
    r(you, "evnx vault list --verbose")
    r(you, "evnx vault list --json")
    h.section("Share")
    r(you, "evnx vault share my-api/production --with nobody@example.org", expect=2)
    r(you, "evnx vault share my-api/production --with alice@example.org --password-stdin", stdin=you.pw)
    r(you, "evnx vault role my-api/production --user alice@example.org --role admin")
    r(you, "evnx vault role my-api/production --user alice@example.org --role admin")
    r(alice, "evnx vault share my-api/production --with bob@example.org --role admin", expect=2)
    r(alice, "evnx vault share my-api/production --with bob@example.org --role developer --password-stdin", stdin=alice.pw)
    r(bob, "evnx vault share my-api/production --with alice@example.org", expect=2)
    r(you, "evnx vault share my-api/production --with you@example.org", expect=2)
    r(alice, "evnx vault share my-api/production --with you@example.org", expect=2)
    r(you, "evnx vault share my-api/production --with alice@example.org --role developer", expect=2)
    r(you, "evnx vault share my-api/production --with alice@example.org --role admin")
    r(you, "evnx vault share my-api/production --with alice@example.org --role owner", expect=2)
    r(you, "evnx vault role my-api/production --user alice@example.org --role owner", expect=2)
    r(you, "evnx vault members my-api/production")
    r(you, "evnx vault members my-api/production --verbose")
    r(alice, "evnx vault list")
    h.section("What a role does not allow")
    r(bob, "evnx vault role my-api/production --user alice@example.org --role viewer", expect=11)
    r(bob, "evnx vault delete my-api/production --yes", expect=11)
    r(alice, "evnx vault revoke my-api/production --user you@example.org", expect=2)
    r(you, "evnx vault revoke my-api/production --user you@example.org", expect=2)
    r(alice, "evnx vault revoke my-api/production --user alice@example.org", expect=2)
    h.section("Revoke")
    r(you, "evnx cloud pull --vault my-api/production --yes --password-stdin", stdin=you.pw, show=False)
    (you.dir / ".env").write_text(ENV + "SENTRY_DSN=https://x@sentry.example/1\n")
    r(you, "evnx cloud push --vault my-api/production --env .env --password-stdin", stdin=you.pw, show=False)
    r(you, "evnx vault revoke my-api/production --user bob@example.org", stdin="", expect=4)
    r(you, "evnx vault revoke my-api/production --user bob@example.org", answers=[("[y/N]", "n")], expect=4)
    r(you, "evnx vault revoke my-api/production --user bob@example.org --dry-run")
    r(you, "evnx vault revoke my-api/production --user bob@example.org", answers=[("[y/N]", "y"), ("aster password", you.password)])
    r(bob, "evnx cloud pull --vault my-api/production --password-stdin", stdin=bob.pw, expect=2)
    h.section("Revoke without a new key")
    r(you, "evnx vault share my-api/production --with bob@example.org --password-stdin", stdin=you.pw, show=False)
    r(you, "evnx vault revoke my-api/production --user bob@example.org --no-rekey", answers=[("[y/N]", "y")])
    h.section("Every vault at once")
    r(you, "evnx vault create billing --environment staging --password-stdin", stdin=you.pw, show=False)
    r(you, "evnx cloud push --vault billing/staging --env .env --password-stdin", stdin=you.pw, show=False)
    r(alice, "evnx vault create reports --environment development --password-stdin", stdin=alice.pw, show=False)
    for v in ("my-api/production", "billing/staging"):
        r(you, f"evnx vault share {v} --with bob@example.org --password-stdin", stdin=you.pw, show=False)
    r(alice, "evnx vault share reports --with bob@example.org --password-stdin", stdin=alice.pw, show=False)
    r(alice, "evnx vault share reports --with you@example.org --role developer --password-stdin", stdin=alice.pw, show=False)
    r(you, "evnx vault revoke --all-vaults --user bob@example.org --dry-run", expect=1)
    r(you, "evnx vault revoke --all-vaults --user bob@example.org --dry-run --json", expect=1)
    r(you, "evnx vault revoke --all-vaults --user bob@example.org", answers=[("[y/N]", "y"), ("aster password", you.password)], expect=1)
    r(you, "evnx vault revoke --all-vaults --user you@example.org", expect=2)
    h.section("Rekey")
    r(you, "evnx vault rekey my-api/production", answers=[("[y/N]", "y"), ("aster password", you.password)])
    h.section("Leave")
    r(you, "evnx vault leave my-api/production", expect=2)
    r(you, "evnx vault leave reports", stdin="", expect=4)
    r(you, "evnx vault leave reports", answers=[("[y/N]", "y")])
    h.section("Delete")
    r(you, "evnx vault delete billing/staging", stdin="", expect=4)
    r(you, "evnx vault delete billing/staging", answers=[("ype", "no")], expect=4)
    r(you, "evnx vault delete billing/staging", answers=[("ype", "billing/staging")])
    r(you, "evnx vault delete my-api --yes", expect=2)
    r(you, "evnx vault delete my-api/production --password-stdin", expect=2)
    h.section("Plan limit")
    for n in ("one", "two"):
        r(you, f"evnx vault create {n} --password-stdin", stdin=you.pw, show=False)
    r(you, "evnx vault create three --password-stdin", stdin=you.pw, expect=12)


def push(u, v, text, **kw):
    (u.home / "scratch.env").write_text(text)
    return h.run(u, f"evnx cloud push --vault {v} --env ../scratch.env --yes --password-stdin", stdin=u.pw, show=False, **kw)


@page
def cloud():
    r = h.run
    you = User(h, "cyou", "me@example.net").join()
    bob = User(h, "cbob", "bob@example.net").join()

    def race():
        """Two pushes at the same moment, until one of them loses."""
        for attempt in range(20):
            files = {}
            for u in (you, bob):
                f = u.home / "race.env"
                f.write_text(ENV + f"FEATURE_NEW_CHECKOUT=1\n{u.name.upper()}={attempt}\n")
            cmd = "evnx cloud push --vault my-api/production --env ../race.env --password-stdin"
            ts = [threading.Thread(target=lambda u=u: files.update({u.name: r(u, cmd, stdin=u.pw, show=False, expect=None)})) for u in (you, bob)]
            [t.start() for t in ts]; [t.join() for t in ts]
            h.failures[:] = [f for f in h.failures if "race.env" not in f]
            lost = [t for t in files.values() if "pushed" not in t]
            if lost:
                h.lines += ["```text", f"$ {cmd}", lost[0].rstrip(), "```", ""]
                return
            for v in re.findall(r"^\s+(\d+) ", r(you, "evnx cloud history", show=False), re.M)[1:]:
                r(you, f"evnx cloud delete-version {v} --yes", show=False)
        h.failures.append("cloud: no push lost the race in 20 tries")
        push(you, "my-api/production", ENV + "FEATURE_NEW_CHECKOUT=1\n")   # the next section needs two versions

    r(you, "git init -q .", show=False)
    r(you, "evnx vault create my-api --environment production --password-stdin", stdin=you.pw, show=False)
    h.section("Binding a directory")
    r(you, "evnx cloud push", stdin="", expect=2)
    r(you, "evnx cloud link my-api/production")
    r(you, "cat .evnx.toml")
    deploy = you.folder("my-api/deploy")
    r(you, "evnx cloud link my-api/production --env .env", cwd=deploy)
    r(you, "tail -3 .evnx.toml")
    r(you, "evnx cloud unlink")
    r(you, "tail -3 .evnx.toml || true")   # 0.16.1 leaves `file` behind; later versions remove it
    (you.dir / ".evnx.toml").unlink(missing_ok=True)
    r(you, "evnx cloud link my-api/production", show=False)
    h.section("Pushing the default .env into production")
    (you.dir / ".env").write_text(ENV)
    r(you, "evnx cloud push", answers=[("[y/N]", "n")], expect=4)
    r(you, "evnx cloud push --vault my-api/production --password-stdin", stdin=you.pw, expect=4)
    (you.dir / ".env.production").write_text(ENV)
    r(you, "evnx cloud push", answers=[("aster password", you.password)])
    r(you, "evnx cloud push --env-name staging --password-stdin", stdin=you.pw, expect=2)
    h.section("A push that removes most of the keys")
    (you.dir / ".env.small").write_text("PORT=8080\n")
    r(you, "evnx cloud push --env .env.small", answers=[("aster password", you.password), ("[y/N]", "n")], expect=4)
    r(you, "evnx cloud push --env .env.small --password-stdin", stdin=you.pw, expect=4)
    h.section("Pulling")
    (you.dir / ".env.production").unlink(); (you.dir / ".env.small").unlink(); (you.dir / ".env").unlink()
    r(you, "evnx cloud pull --password-stdin", stdin=you.pw)
    r(you, "evnx cloud pull --password-stdin", stdin=you.pw)
    r(you, "evnx cloud pull --gitignore --yes --password-stdin", stdin=you.pw)
    (you.dir / ".env").write_text(ENV + "LOCAL_DEBUG=1\n")
    r(you, "evnx cloud pull", answers=[("aster password", you.password), ("[y/N]", "n")], expect=4)
    r(you, "evnx cloud pull --password-stdin", stdin=you.pw, expect=4)
    r(you, "evnx cloud pull --yes --password-stdin", stdin=you.pw)
    r(you, "ls -la .env .env.bak; cat .gitignore")
    r(you, "evnx cloud pull --force", expect=2)
    r(you, "evnx cloud pull --version 0", expect=2)
    r(you, "evnx cloud pull --version 9 --password-stdin", stdin=you.pw, expect=2)
    r(you, "evnx cloud pull --env - --password-stdin 2>/dev/null | head -1", stdin=you.pw)
    r(you, "evnx cloud pull", stdin="", expect=2)
    h.section("EVNX_MASTER_PASSWORD")
    r(you, "evnx cloud pull --yes", env={"EVNX_MASTER_PASSWORD": you.password})
    (you.home / "master").write_text(you.pw)
    r(you, "evnx cloud pull --yes", env={"EVNX_MASTER_PASSWORD_FILE": str(you.home / "master")})
    h.section("Comparing the local file")
    (you.dir / ".env").write_text(ENV.replace("db/app", "db2/app") .replace("PORT=8080\n", "") + "LOCAL_DEBUG=1\n")
    r(you, "evnx cloud diff --local --password-stdin", stdin=you.pw, expect=1)
    r(you, "evnx cloud pull --yes --password-stdin", stdin=you.pw, show=False)
    r(you, "evnx cloud diff --local --password-stdin", stdin=you.pw)
    h.section("Teammate pushes; history, diff, watch, audit")
    r(you, "evnx vault share my-api/production --with bob@example.net --role developer --password-stdin", stdin=you.pw, show=False)
    watch = {}
    t = threading.Thread(target=lambda: watch.update(text=r(you, "timeout -s INT 60 evnx cloud watch --interval 5 --on-change -- sh -c 'echo \"  hook: $EVNX_WATCH_VAULT v$EVNX_WATCH_VERSION\"'", expect=None, show=False)))
    t.start(); time.sleep(4)
    push(bob, "my-api/production", ENV + "FEATURE_NEW_CHECKOUT=1\nSENTRY_DSN=https://x@sentry.example/1\n")
    time.sleep(12)
    push(bob, "my-api/production", ENV + "FEATURE_NEW_CHECKOUT=1\n")
    time.sleep(12)
    push(you, "my-api/production", (ENV + "FEATURE_NEW_CHECKOUT=1\n").replace("db/app", "db3/app"))
    t.join()
    h.failures[:] = [f for f in h.failures if "timeout -s INT" not in f]
    h.lines += ["```text", "$ evnx cloud watch --interval 5 --on-change -- sh -c '…'   (60 seconds, stopped with Ctrl-C)", watch["text"].rstrip(), "```", ""]
    r(you, "evnx cloud watch --once")
    r(you, "evnx cloud watch --interval 1", expect=2)
    r(you, "evnx cloud history")
    r(you, "evnx cloud history --json --limit 1")
    r(you, "evnx cloud diff --from 2 --to 3")
    r(you, "evnx cloud diff")
    r(you, "evnx cloud audit")
    r(you, "evnx cloud audit --last 30d --event push")
    h.section("Deleting an old version, and the plan's limit of five")
    (you.dir / ".env.next").write_text(ENV + "FEATURE_NEW_CHECKOUT=1\nMINE=1\n")
    push(bob, "my-api/production", ENV + "FEATURE_NEW_CHECKOUT=1\nTHEIRS=0\n")
    r(you, "evnx cloud push --env .env.next --password-stdin", stdin=you.pw, expect=12)
    r(you, "evnx cloud delete-version 1", stdin="", expect=4)
    r(you, "evnx cloud delete-version 1 --yes")
    r(you, "evnx cloud delete-version 2 --yes", show=False)
    h.section("Someone else pushed first")
    race()
    h.section("Deleting a version")
    r(you, "evnx cloud history")
    latest = re.findall(r"^\s+(\d+) ", r(you, "evnx cloud history", show=False), re.M)[0]
    r(you, f"evnx cloud delete-version {latest} --yes", expect=2)
    r(bob, f"evnx cloud delete-version --latest --vault my-api/production --yes", expect=11)
    r(you, "evnx cloud delete-version --latest", answers=[("ype", "nope")], expect=4)
    r(you, "evnx cloud delete-version --latest", answers=[("ype", "my-api/production")])
    (you.dir / ".env").unlink()
    r(you, "evnx cloud pull --password-stdin", stdin=you.pw)
    h.section("Another machine that had seen the deleted version")
    r(bob, "evnx cloud pull --vault my-api/production --yes --password-stdin", stdin=bob.pw)
    h.section("cloud run")
    r(you, "evnx cloud run --password-stdin -- sh -c 'echo \"port is $PORT, key is $STRIPE_SECRET_KEY\"'", stdin=you.pw)
    r(you, "evnx cloud run --password-stdin --include 'NOPE_*' -- true", stdin=you.pw, expect=2)
    r(you, "evnx cloud run --password-stdin --include 'PORT' -- sh -c 'exit 7'", stdin=you.pw, expect=7)
    r(you, "evnx cloud run --password-stdin -- sh -c 'kill -TERM $$'", stdin=you.pw, expect=143)
    r(you, "evnx cloud run --password-stdin -- no-such-command", stdin=you.pw, expect=2)
    r(you, "evnx cloud run echo hi", expect=2)
    r(you, "evnx cloud run --vault no-such-vault -- true", expect=2)
    r(you, "evnx cloud run --min-version 12 -- true", expect=2)
    r(you, "evnx cloud run --password-stdin --prefer env -- sh -c 'echo $PORT'", stdin=you.pw, env={"PORT": "9999"})
    h.section("Several vaults at once")
    r(you, "evnx vault create shared --environment production --password-stdin", stdin=you.pw, show=False)
    push(you, "shared/production", "SMTP_HOST=mail.example.net\nPORT=3000\n")
    two = "--vault shared/production --vault my-api/production"
    r(you, f"evnx cloud run {two} --password-stdin -- sh -c 'echo $PORT'", stdin=you.pw, expect=2)
    r(you, f"evnx cloud run {two} --allow-override --password-stdin -- sh -c 'echo $PORT $SMTP_HOST'", stdin=you.pw)
    r(you, f"evnx cloud run {two} --version 2 -- true", expect=2)
    r(you, f"evnx cloud pull {two} --allow-override --env merged.env --password-stdin", stdin=you.pw)
    r(you, "grep -o '^[A-Z_]*=' merged.env")
    h.section("Status and an unreachable server")
    r(you, "evnx cloud status")
    r(you, "evnx cloud status --ping")
    r(you, "evnx cloud status --check")
    r(you, "evnx cloud status --ping --server http://127.0.0.1:9", expect=13)
    r(you, "evnx cloud history --server http://127.0.0.1:9", expect=10)
    h.section("The master password is wrong")
    r(you, "evnx cloud pull --password-stdin", stdin="a typo\n", expect=2)


@page
def ci_tokens():
    r = h.run
    you = User(h, "tyou", "you@example.dev").join()
    r(you, "evnx vault create my-api --environment production --password-stdin", stdin=you.pw, show=False)
    r(you, "evnx vault create other --environment production --password-stdin", stdin=you.pw, show=False)
    push(you, "my-api/production", ENV)
    vid, other = you.vault_id("my-api/production"), you.vault_id("other/production")
    ci = User(h, "runner", "CI job")
    r(you, "evnx auth token create ci-deploy --scope read --vault my-api/production -q > ../t; cat ../t", show=False)
    r(you, "evnx auth key-bundle -q > ../b", show=False)
    T, B = (you.home / "t").read_text().strip(), (you.home / "b").read_text().strip()
    full = {"EVNX_TOKEN": T, "EVNX_MASTER_PASSWORD": you.password, "EVNX_KEY_BUNDLE": B, "EVNX_VAULT_ID": vid}
    v = '--vault "$EVNX_VAULT_ID"'
    h.section("Three secrets")
    r(ci, f"evnx cloud run {v} -- sh -c 'echo \"port $PORT, key $STRIPE_SECRET_KEY\"; env | grep -c ^EVNX_'", env=full, expect=1)
    r(ci, f"evnx cloud pull {v} --env .env --yes", env=full)
    r(ci, f"evnx cloud pull {v} --env .env --yes -q", env=full)
    (you.home / "bundle-file").write_text(B + "\n")
    r(ci, "evnx auth status", env={"EVNX_TOKEN": T, "EVNX_KEY_BUNDLE_FILE": str(you.home / "bundle-file")})
    h.section("Something is missing or wrong")
    r(ci, f"evnx cloud pull {v} --yes", env={**full, "EVNX_KEY_BUNDLE": None}, expect=11)
    r(ci, f"evnx cloud pull {v} --yes", env={**full, "EVNX_KEY_BUNDLE": "not-a-bundle"}, expect=2)
    r(ci, f"evnx cloud pull {v} --yes", env={**full, "EVNX_KEY_BUNDLE": B[:60]}, expect=2)
    r(ci, f"evnx cloud pull {v} --yes", env={**full, "EVNX_MASTER_PASSWORD": "old password"}, expect=2)
    r(ci, f"evnx cloud pull {v} --yes", env={**full, "EVNX_TOKEN": "evnx_tok_mistyped"}, expect=10)
    h.section("Scope")
    r(ci, "evnx cloud pull --vault my-api/production --yes", env=full, expect=2)
    r(ci, f"evnx cloud history --vault {other}", env=full, expect=11)
    r(ci, f"evnx cloud push {v} --env .env", env=full, expect=11)
    r(ci, "evnx vault list", env=full, expect=11)
    r(ci, f"evnx cloud history {v} --limit 5", env=full)
    r(ci, f"evnx vault members {vid}", env=full)
    r(ci, f"evnx cloud audit {v}", env=full)
    r(ci, f"evnx cloud diff --local {v} --env .env", env=full)
    r(ci, f"evnx cloud export {v} --output ../out", env=full, expect=0)
    h.section("After a master-password change")
    new = "a different long passphrase"
    r(you, "evnx auth rotate-master-password --yes", answers=[("Current master password", you.password), ("Master password", new), ("onfirm", new)])
    r(ci, f"evnx cloud pull {v} --yes", env={**full, "EVNX_MASTER_PASSWORD": new}, expect=2)
    r(you, "evnx auth key-bundle -q > ../b2", show=False, expect=0)
    r(ci, f"evnx cloud pull {v} --yes", env={**full, "EVNX_MASTER_PASSWORD": new, "EVNX_KEY_BUNDLE": (you.home / "b2").read_text().strip()})


@page
def several_vaults():
    """The multi-vault blog post, and `leave`."""
    r = h.run
    you = User(h, "syou", "vaults@example.com").join()
    for n in ("acme-shared", "acme"):
        r(you, f"evnx vault create {n} --environment production --password-stdin", stdin=you.pw, show=False)
    push(you, "acme-shared/production", "# shared by every app\nSENTRY_DSN=https://x@sentry.example/1\nDATABASE_URL=postgres://old\n")
    push(you, "acme/production", "DATABASE_URL=postgres://new\nPORT=8080\n")
    two = "--vault acme-shared/production --vault acme/production"
    r(you, "evnx cloud run --vault acme/prod -- true", expect=2)
    r(you, f"evnx cloud run {two} --password-stdin -- npm start", stdin=you.pw, expect=2)
    r(you, f"evnx cloud run {two} --allow-override --password-stdin -- true", stdin=you.pw)
    r(you, f"evnx cloud run {two} --allow-override -q --password-stdin -- true", stdin=you.pw)
    r(you, f"evnx cloud pull {two} --allow-override --env .env --password-stdin", stdin=you.pw)
    r(you, "evnx cloud run --vault acme/production --allow-override --password-stdin -- true", stdin=you.pw)
    h.section("The hint that vault create prints (0.16.1: link has no --vault)")
    r(you, "evnx cloud link --vault acme/production", expect=2)


@page
def round_trip():
    r = h.run
    you = User(h, "ryou", "round@example.com").join()
    d = you.folder("evnx-roundtrip")
    r(you, "evnx cloud status --ping && evnx auth status", cwd=d)
    r(you, r"""printf '# leading comment\n\nZEBRA_LAST=ordering-must-survive\nAPI_TOKEN=super-secret-value-123\nQUOTED="value with  spaces"\nSINGLE='"'"'single quoted'"'"'\nUNICODE=café-日本\nTRAILING=ws   \n\n# trailing comment\n' > .env.development; cat -A .env.development | tail -3""", cwd=d)
    PW = {"PW": you.password}
    pipe = "printf '%s\\n' \"$PW\" | "
    t = "roundtrip-test/development"
    r(you, pipe + "evnx vault create roundtrip-test --environment development --password-stdin", cwd=d, env=PW)
    r(you, pipe + f"evnx cloud push --vault {t} --env .env.development --password-stdin", cwd=d, env=PW)
    r(you, pipe + f"evnx cloud pull --vault {t} --env .env.pulled --password-stdin", cwd=d, env=PW)
    r(you, 'cmp .env.development .env.pulled && echo "PASS: byte-identical"', cwd=d, says="PASS")
    r(you, pipe + f"""evnx cloud run --vault {t} --password-stdin -- \\
  sh -c 'tr "\\0" "\\n" < /proc/self/cmdline | grep -q "super-secret-value-123" \\
      && {{ echo "FAIL: secret is in argv (visible in ps)"; exit 9; }}; \\
    echo "PASS: secret not in argv"; \\
    [ "$API_TOKEN" = "super-secret-value-123" ] || {{ echo "FAIL: not injected"; exit 8; }}; \\
    echo "PASS: injected into env"; \\
    [ "$UNICODE" = "café-日本" ] && echo "PASS: unicode survived"; \\
    exit 42'""", cwd=d, env=PW, expect=42, says=["not in argv", "injected into env", "unicode survived"])
    r(you, pipe + f"""evnx cloud run --vault {t} \\
  --include 'API_*,UNICODE' --password-stdin -- \\
  sh -c '[ -n "$API_TOKEN" ] && [ -z "${{ZEBRA_LAST+set}}" ] \\
    && echo "PASS: --include kept only what was asked for" || echo "FAIL: filter leaked"'""", cwd=d, env=PW, says="PASS")
    r(you, pipe + f"evnx cloud run --vault {t} --include 'NOSUCH_*' --password-stdin -- echo 'this should never print'", cwd=d, env=PW, expect=2)
    r(you, f"evnx cloud history --vault {t}", cwd=d)
    r(you, f"evnx cloud link {t} && cat .evnx.toml", cwd=d)
    r(you, pipe + "evnx cloud pull --yes --password-stdin", cwd=d, env=PW)
    r(you, "evnx cloud unlink", cwd=d)
    r(you, f"evnx vault delete {t} --yes", cwd=d)


@page
def sharing():
    r = h.run
    h.section("Register")
    aj = User(h, "aj", "aj@example.test")
    r(aj, f"evnx auth register --email {aj.email} --password-stdin", stdin=aj.pw)
    h.open_verification_link(aj.email)
    r(aj, f"evnx auth login --email {aj.email} --password-stdin", stdin=aj.pw)
    joy, roy = User(h, "joy", "joy@example.test", "joys own passphrase here").join(), User(h, "roy", "roy@example.test", "roys own passphrase here").join()
    p = "myapp/production"
    r(aj, "evnx vault create myapp --environment production --password-stdin", stdin=aj.pw)
    (aj.dir / ".env.production").write_text(ENV)
    r(aj, f"evnx cloud push --vault {p} --password-stdin", stdin=aj.pw)
    r(aj, f"evnx vault share {p} --with joy@example.test --role developer -v --password-stdin", stdin=aj.pw)
    r(aj, f"evnx vault share {p} --with roy@example.test --role viewer --password-stdin", stdin=aj.pw)
    r(aj, f"evnx vault share {p} --with nobody@example.test", expect=2)
    r(joy, "evnx vault list")
    r(joy, f"evnx cloud pull --vault {p} --password-stdin", stdin=joy.pw)
    r(joy, f"evnx cloud pull --vault {p} --env .env.production --password-stdin", stdin=joy.pw)
    r(joy, f"cmp .env.production {aj.dir}/.env.production && stat -c %a .env.production", says="600")
    r(joy, f"evnx cloud pull --vault {p} --password-stdin", stdin="wrong\n", expect=2)
    r(roy, f"evnx cloud pull --vault {p} --env .env.production --password-stdin", stdin=roy.pw, show=False)
    with open(joy.dir / ".env.production", "a") as f:
        f.write("SENTRY_DSN=https://x@sentry.example/1\n")
    r(joy, f"evnx cloud push --vault {p} --env .env.production --password-stdin", stdin=joy.pw)
    r(roy, f"evnx cloud push --vault {p} --env .env.production --password-stdin", stdin=roy.pw, expect=11)
    r(joy, f"evnx vault share {p} --with nobody@example.test", expect=2)
    r(aj, f"evnx vault share {p} --with joy@example.test --role developer")
    r(aj, f"evnx vault share {p} --with joy@example.test --role admin", expect=2)
    r(joy, f"evnx vault share {p} --with aj@example.test", expect=2)
    r(aj, f"evnx vault revoke {p} --user roy@example.test", answers=[("[y/N]", "y"), ("aster password", aj.password)])
    r(roy, f"evnx cloud pull --vault {p} --password-stdin", stdin=roy.pw, expect=2)
    r(joy, f"evnx cloud pull --vault {p} --env .env.production --yes --password-stdin", stdin=joy.pw)


only = args.only.split(",") if args.only else list(PAGES)
print(subprocess.run([args.evnx, "--version"], capture_output=True, text=True).stdout.strip(), "against", args.server)
try:
    for name in only:
        h.page(name)
        PAGES[name]()
finally:
    h.save()
print(f"\n{h.count} commands, {len(h.failures)} unexpected. Transcripts in {args.out}")
for f in h.failures:
    print("\n" + f)
sys.exit(1 if h.failures else 0)
