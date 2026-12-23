#!/usr/bin/env bash
# The test repositories from evnx.dev/blog/evnx-vs-infisical-pre-commit-scan
#
#   bash scan-comparison.sh cases   ./cases      ten files, one situation each
#   bash scan-comparison.sh vendors ./vendors    sixteen vendor token formats
#
# Every key is random and made here. None of them opens anything.
# The folder must not exist yet; nothing is deleted.
set -eu
kind="${1:-}"; dir="${2:-}"
case "$kind" in cases | vendors) ;; *) echo "usage: $0 cases|vendors DIR" >&2; exit 2 ;; esac
[ -n "$dir" ] && [ ! -e "$dir" ] || { echo "$0: give a folder that does not exist yet" >&2; exit 2; }
mkdir -p "$dir"; cd "$dir"; git init -q
git config user.email test@example.com; git config user.name test

if [ "$kind" = cases ]; then python3 - <<'PY'
import random,string,zlib,base64
r=random.Random(20261224)
an=string.ascii_letters+string.digits
s=lambda n,a=an:"".join(r.choice(a) for _ in range(n))
def b62(n):
    a=string.digits+string.ascii_uppercase+string.ascii_lowercase;o=""
    while n:o=a[n%62]+o;n//=62
    return o.rjust(6,"0")
body=s(30);ok="ghp_"+body+b62(zlib.crc32(body.encode()));bad="ghp_"+s(36)
pw=s(20)
f={
"01-stripe.ts":'export const stripe = new Stripe("sk_live_%s");\n'%s(24),
"02-aws.py":'AWS_ACCESS_KEY_ID = "AKIA%s"\nAWS_SECRET_ACCESS_KEY = "%s"\n'%(s(16,"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"),s(40)),
"03-github-real-checksum.yml":'token: %s\n'%ok,
"04-github-bad-checksum.yml":'token: %s\n'%bad,
"05-database.js":'const db = connect("postgres://app:%s@db.internal.acme.io:5432/app");\n'%pw,
"06-k8s-secret.yaml":'apiVersion: v1\nkind: Secret\nmetadata:\n  name: app\ndata:\n  DATABASE_URL: %s\n'%base64.b64encode(("postgres://app:%s@db.internal.acme.io:5432/app"%pw).encode()).decode(),
"07-private-key.pem":'-----BEGIN RSA PRIVATE KEY-----\n'+"\n".join(s(64) for _ in range(12))+'\n-----END RSA PRIVATE KEY-----\n',
"08-generic.env":'SESSION_SECRET=%s\n'%s(48),
"09-placeholders.env.example":'STRIPE_SECRET_KEY=sk_live_your_key_here\nDATABASE_URL=postgres://user:password@localhost:5432/app\nAPI_KEY=changeme\nAWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE\n',
"10-not-secrets.json":'{"commit":"%s","build_id":"3f2b8c1e-9d47-4c55-8a1e-7b0c6d5e4f3a","integrity":"sha512-%s=="}\n'%(s(40,"0123456789abcdef"),s(86)),
}
for n,t in f.items(): open(n,"w").write(t)
PY
else python3 - <<'PY'
import random,string
r=random.Random(7);an=string.ascii_letters+string.digits;hx="0123456789abcdef"
s=lambda n,a=an:"".join(r.choice(a) for _ in range(n))
f={"slack-webhook":"https://hooks.slack.com/services/T%s/B%s/%s"%(s(10,string.ascii_uppercase+string.digits),s(10,string.ascii_uppercase+string.digits),s(24)),
"slack-bot":"xoxb-%s-%s-%s"%(s(12,string.digits),s(12,string.digits),s(24)),
"gitlab-pat":"glpat-"+s(20),"npm":"npm_"+s(36),"sendgrid":"SG.%s.%s"%(s(22),s(43)),"twilio":"SK"+s(32,hx),
"shopify":"shpat_"+s(32,hx),"linear":"lin_api_"+s(40),"databricks":"dapi"+s(32,hx),"digitalocean":"dop_v1_"+s(64,hx),
"telegram":"%s:AA%s"%(s(10,"123456789"),s(33)),"anthropic":"sk-ant-api03-%sAA"%s(93),"google":"AIza"+s(35),"huggingface":"hf_"+s(34,string.ascii_letters),"postman":"PMAK-%s-%s"%(s(24,hx),s(34,hx)),"hashicorp-vault":"hvs."+s(95)}
for n,v in f.items(): open(n+".txt","w").write("client = connect('%s')\n"%v)
PY
fi
git add -A
echo "staged $(git diff --cached --name-only | wc -l) files in $dir"
