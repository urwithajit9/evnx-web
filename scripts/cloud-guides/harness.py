"""Run evnx against a LOCAL evnx-server and record what it really prints.

Standard library only. Used by capture.py; see README.md in this folder.
"""
import base64, fcntl, hashlib, hmac, json, os, pty, re, select, shutil, signal
import struct, subprocess, sys, termios, time, urllib.request
from pathlib import Path
from urllib.parse import urlparse

PUBLIC = "https://api.evnx.dev"


class Harness:
    def __init__(self, evnx, server, log, work, out):
        if urlparse(server).hostname not in ("127.0.0.1", "localhost", "::1"):
            sys.exit(f"refusing to run against {server}: this script creates and deletes accounts, local servers only")
        self.evnx, self.server, self.log = evnx, server, Path(log)
        self.work, self.out = Path(work), Path(out)
        shutil.rmtree(self.work, ignore_errors=True)
        self.work.mkdir(parents=True)
        self.out.mkdir(parents=True, exist_ok=True)
        (self.work / "bin").mkdir()
        os.symlink(evnx, self.work / "bin" / "evnx")
        self.lines, self.failures, self.count = [], [], 0

    # ── the transcript ──────────────────────────────────────────────────
    def page(self, name):
        self.save()
        self.name, self.lines = name, [f"# {name}", ""]
        print(f"\n{name}")

    def section(self, title):
        self.lines += [f"## {title}", ""]

    def save(self):
        if self.lines:
            (self.out / f"{self.name}.md").write_text("\n".join(self.lines) + "\n")

    def scrub(self, text):
        text = re.sub(r"\x1b\[[0-9;?]*[A-Za-z]", "", text).replace("\r\n", "\n")
        text = text.replace(self.server, PUBLIC)
        text = re.sub(re.escape(str(self.work)) + r"/home/[a-z]+", "/home/you", text)
        text = re.sub(r"evnx_tok_[A-Za-z0-9_-]{8,}", "evnx_tok_…", text)
        return re.sub(r"evnxkb1_[A-Za-z0-9_-]{8,}", "evnxkb1_…", text)

    # ── one command ─────────────────────────────────────────────────────
    def run(self, user, cmd, expect=0, answers=None, stdin=None, env=None, cwd=None, says=None, show=True):
        """Run `cmd` in a shell as `user`. `answers` ([(prompt, reply)]) gives it a terminal."""
        e = {k: v for k, v in os.environ.items() if not k.startswith("EVNX_") and k not in ("CI",)}
        e.update(HOME=str(user.home), EVNX_CONFIG_DIR=str(user.home / ".config/evnx"),
                 PATH=f"{self.work / 'bin'}:{e['PATH']}", TERM="xterm", COLUMNS="100", TZ="UTC")
        e.update(EVNX_SERVER=self.server)
        for k, v in (env or {}).items():
            e.pop(k, None) if v is None else e.__setitem__(k, v)
        where = cwd or user.dir
        if answers is None:
            r = subprocess.run(["bash", "-c", cmd], cwd=where, env=e, input=stdin, text=True,
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=180, start_new_session=True)
            code, text = r.returncode, r.stdout
        else:
            code, text = self._tty(cmd, where, e, answers)
        text = self.scrub(text)
        self.count += 1
        ok = (code == expect) and all(s in text for s in ([says] if isinstance(says, str) else says or []))
        if not ok:
            self.failures.append(f"{self.name}: $ {cmd}\n    exit {code}, expected {expect}; expected text: {says!r}\n" + text[-900:])
        if show:
            self.lines += [f"`{user.email}`" + (" (terminal)" if answers is not None else ""), "", "```text",
                           f"$ {self.scrub(cmd)}", text.rstrip("\n"), f"[exit {code}]" + ("" if ok else "   <-- UNEXPECTED"), "```", ""]
        print("  " + ("ok  " if ok else "FAIL") + f" [{code}] {cmd[:100]}")
        return text

    def _tty(self, cmd, cwd, env, answers):
        pid, fd = pty.fork()
        if pid == 0:
            os.chdir(cwd)
            os.execvpe("bash", ["bash", "-c", cmd], env)
        fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", 40, 100, 0, 0))
        buf, seen, todo, end = "", 0, list(answers), time.time() + 180
        while time.time() < end:
            if select.select([fd], [], [], 0.2)[0]:
                try:
                    chunk = os.read(fd, 65536)
                except OSError:
                    break
                if not chunk:
                    break
                buf += chunk.decode("utf-8", "replace")
            if todo and todo[0][0] in buf[seen:]:
                seen = len(buf)
                reply = todo.pop(0)[1]
                time.sleep(0.3)
                if callable(reply):
                    reply = reply(buf)
                if reply == "^C":
                    os.write(fd, b"\x03")
                elif reply is not None:
                    os.write(fd, reply.encode() + b"\r")
        else:
            os.kill(pid, signal.SIGKILL)
        _, status = os.waitpid(pid, 0)
        if todo:
            buf += f"\n[never asked: {todo[0][0]}]"
        return os.waitstatus_to_exitcode(status), buf

    # ── the things a person does outside the CLI ────────────────────────
    def open_verification_link(self, email):
        """Read the link the development server logs in place of an email, and open it."""
        for _ in range(50):
            hits = [l for l in self.log.read_text().splitlines() if f"recipient={email} " in l and "token=" in l]
            if hits:
                break
            time.sleep(0.2)
        token = re.search(r"token=([A-Za-z0-9_-]+)", hits[-1]).group(1)
        self.api("/api/v1/auth/verify-email", {"token": token})

    def api(self, path, body):
        req = urllib.request.Request(self.server + path, json.dumps(body).encode(), {"content-type": "application/json"})
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.read().decode()


class User:
    def __init__(self, h, name, email, password="correct horse battery staple"):
        self.h, self.name, self.email, self.password = h, name, email, password
        self.home = h.work / "home" / name
        self.dir = self.home / "my-api"
        self.dir.mkdir(parents=True)

    @property
    def pw(self):
        return f"{self.password}\n"

    def folder(self, name):
        d = self.home / name
        d.mkdir(parents=True, exist_ok=True)
        return d

    def join(self):
        """Register, verify and sign in, without recording it."""
        self.h.run(self, f"evnx auth register --email {self.email} --password-stdin", stdin=self.pw, show=False)
        self.h.open_verification_link(self.email)
        self.h.run(self, f"evnx auth login --email {self.email} --password-stdin", stdin=self.pw, show=False)
        return self

    def vault_id(self, name):
        import subprocess as sp
        text = sp.run([self.h.evnx, "vault", "list", "--json"], capture_output=True, text=True,
                      env={**os.environ, "EVNX_CONFIG_DIR": str(self.home / ".config/evnx"), "EVNX_SERVER": self.h.server}).stdout
        for v in json.loads(text)["vaults"]:
            if f"{v['name']}/{v['environment']}" == name:
                return v["id"]
        raise KeyError(name)


def totp(secret, skew=0):
    key = base64.b32decode(secret + "=" * (-len(secret) % 8))
    d = hmac.new(key, struct.pack(">Q", int(time.time()) // 30 + skew), hashlib.sha1).digest()
    o = d[-1] & 15
    return f"{(struct.unpack('>I', d[o:o + 4])[0] & 0x7FFFFFFF) % 1000000:06d}"
