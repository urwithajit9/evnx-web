/**
 * Persona landing pages (/for/<slug>) — one data file, no per-page code.
 *
 * ⚠️ Every `commands[].cmd` here was checked against the real binary
 * (`evnx <subcommand> --help` resolves). `docs` slugs are guide paths under
 * packages/docs-content/guides/<section>/<slug>; they are turned into links
 * with docsUrl() at render time. Add a command only after running it.
 */

export type PersonaCommand = {
  /** The command as shown to the reader. */
  cmd: string;
  /** What it does for this persona, in one short sentence. */
  note: string;
  /** Docs path of the command's reference page, e.g. "commands/scan". */
  guide: string;
};

export type PersonaDoc = {
  label: string;
  /** Guide path: "<section>/<slug>". */
  slug: string;
};

export type Persona = {
  slug: string;
  /** Short name, used in nav and cards. */
  name: string;
  /** Page <h1>. */
  title: string;
  /** One-line pitch. */
  pitch: string;
  problems: { title: string; body: string }[];
  commands: PersonaCommand[];
  docs: PersonaDoc[];
};

export const personas: Persona[] = [
  {
    slug: "frontend",
    name: "Frontend",
    title: "evnx for frontend developers",
    pitch: "Keep Next.js and Vite env files honest, and keep server secrets out of the browser bundle.",
    problems: [
      {
        title: "A secret ends up in the client bundle",
        body: "One wrong NEXT_PUBLIC_ or VITE_ prefix ships a key to every visitor.",
      },
      {
        title: "Your .env and .env.example drift apart",
        body: "A teammate pulls, the app boots with an undefined variable, and the error is three layers deep.",
      },
      {
        title: "Preview and production differ in ways nobody noted",
        body: "Hosting dashboards hold the real values, and nothing compares them with your local file.",
      },
    ],
    commands: [
      { cmd: "evnx validate", note: "Check .env against .env.example and flag missing or empty keys.", guide: "commands/validate" },
      { cmd: "evnx scan --staged", note: "Scan what you are about to commit for real-looking secrets.", guide: "commands/scan" },
      { cmd: "evnx platform diff --to vercel", note: "Compare local variable names with a Vercel environment, without printing values.", guide: "commands/platform" },
      { cmd: "evnx run -- npm run dev", note: "Start the dev server with the variables in its environment.", guide: "commands/run" },
    ],
    docs: [
      { label: "Frontend: Next.js and Vite", slug: "use-cases/frontend-nextjs-vite" },
      { label: "How env reaches your tools", slug: "reference/how-env-reaches-your-tools" },
      { label: "Prevent secret leaks", slug: "use-cases/prevent-secret-leaks" },
      { label: "Quick start", slug: "getting-started/quick-start" },
    ],
  },
  {
    slug: "python",
    name: "Python",
    title: "evnx for Python developers",
    pitch: "One contract for FastAPI and Django settings, checked before the server starts.",
    problems: [
      {
        title: "Settings fail at import time",
        body: "A missing variable shows up as a stack trace from deep inside your settings module.",
      },
      {
        title: "python-dotenv loads whatever is there",
        body: "It reads the file but does not say which keys the project requires or what shape they take.",
      },
      {
        title: "A DEBUG or SECRET_KEY value goes to git",
        body: "Local files get committed, and Django secrets are easy to mistake for harmless config.",
      },
    ],
    commands: [
      { cmd: "evnx spec check", note: "Check the declared contract against .env.example and .env.", guide: "commands/spec" },
      { cmd: "evnx validate --strict", note: "Also report variables that are set but not declared in the template.", guide: "commands/validate" },
      { cmd: "evnx run -- uvicorn app.main:app", note: "Start the server with variables in its environment, no dotenv call needed.", guide: "commands/run" },
      { cmd: "evnx scan hook install", note: "Install a pre-commit hook that scans staged changes.", guide: "commands/scan" },
    ],
    docs: [
      { label: "Python backends: FastAPI and Django", slug: "use-cases/python-backend-fastapi-django" },
      { label: "How env reaches your tools", slug: "reference/how-env-reaches-your-tools" },
      { label: "Prevent secret leaks", slug: "use-cases/prevent-secret-leaks" },
      { label: "Quick start", slug: "getting-started/quick-start" },
    ],
  },
  {
    slug: "devops",
    name: "DevOps",
    title: "evnx for DevOps and platform engineers",
    pitch: "Turn one .env into Kubernetes, Compose, Terraform and CI variables, and gate pipelines on the result.",
    problems: [
      {
        title: "Hand-copied variables in every manifest",
        body: "Compose files, Kubernetes Secrets and CI settings each hold their own copy, and they disagree.",
      },
      {
        title: "Long-lived cloud tokens in CI",
        body: "Static keys sit in pipeline settings long after the person who made them has moved on.",
      },
      {
        title: "Nobody knows what a deploy was given",
        body: "When config differs between environments, finding the difference is manual work.",
      },
    ],
    commands: [
      { cmd: "evnx convert --to kubernetes --name myapp", note: "Write a Kubernetes Secret from your .env.", guide: "commands/convert" },
      { cmd: "evnx convert --to docker-compose", note: "Write the Compose form of the same variables.", guide: "commands/convert" },
      { cmd: "evnx diff .env.staging .env.production", note: "Compare two environments: missing keys and differing values (values hidden unless --show-values).", guide: "commands/diff" },
      { cmd: "evnx validate --format github", note: "Emit inline annotations on pull requests.", guide: "commands/validate" },
    ],
    docs: [
      { label: "Containers: Docker Compose and Kubernetes", slug: "use-cases/containers-docker-compose-kubernetes" },
      { label: "GitHub Actions", slug: "integrations/github-actions" },
      { label: "CI/CD and cloud tokens", slug: "integrations/ci-cd-cloud-tokens" },
      { label: "AWS", slug: "use-cases/use-cases-aws" },
      { label: "Monorepos: pnpm and Turborepo", slug: "use-cases/monorepo-pnpm-turborepo" },
    ],
  },
  {
    slug: "teams",
    name: "Teams",
    title: "evnx for teams",
    pitch: "Share env files through an encrypted vault instead of chat messages.",
    problems: [
      {
        title: "Secrets travel by chat and email",
        body: "New hires get a pasted file, and it lives in message history for good.",
      },
      {
        title: "Offboarding means rotating everything",
        body: "Nobody knows who still holds a copy, so the safe answer is to change every key.",
      },
      {
        title: "Every laptop has a different .env",
        body: "Variables drift between machines, and bugs only reproduce on one of them.",
      },
    ],
    commands: [
      { cmd: "evnx vault create my-app", note: "Create an encrypted vault; the key is wrapped on your machine.", guide: "commands/vault" },
      { cmd: "evnx cloud push", note: "Encrypt a .env here and upload it as a new version.", guide: "commands/cloud" },
      { cmd: "evnx vault share my-app --with teammate@example.com", note: "Re-wrap the vault key for a teammate's account.", guide: "commands/vault" },
      { cmd: "evnx cloud run -- npm start", note: "Run with the vault's variables, with no plaintext file on disk.", guide: "commands/cloud" },
    ],
    docs: [
      { label: "Team collaboration", slug: "use-cases/team-collaboration" },
      { label: "Sharing a vault with a teammate", slug: "use-cases/sharing-a-vault-with-a-teammate" },
      { label: "Open-source maintainers", slug: "use-cases/open-source-maintainers" },
      { label: "Node backends: Hono and Express", slug: "use-cases/node-backend-hono-express" },
    ],
  },
  {
    slug: "security",
    name: "Security",
    title: "evnx for security teams",
    pitch: "Find leaked secrets in files and history, and enforce scan policy where a pull request cannot edit it.",
    problems: [
      {
        title: "Secrets already in git history",
        body: "Removing a file does not remove the key. It is still in every clone.",
      },
      {
        title: "Scan settings that the change under review can edit",
        body: "A pull request that disables a rule can also pass the check that rule would have failed.",
      },
      {
        title: "No stop before the commit",
        body: "Server-side scanning finds a leak after it has already been pushed.",
      },
    ],
    commands: [
      { cmd: "evnx scan --history", note: "Scan every reachable commit, including secrets added and later removed.", guide: "commands/scan" },
      { cmd: "evnx scan --policy ci/scan-policy.toml", note: "Apply a policy file that .evnx.toml cannot override.", guide: "commands/scan" },
      { cmd: "evnx scan hook install --pre-push", note: "Block a push that adds secrets.", guide: "commands/scan" },
      { cmd: "evnx doctor", note: "Check env files, Git config and project structure.", guide: "commands/doctor" },
    ],
    docs: [
      { label: "Security teams", slug: "use-cases/security-teams" },
      { label: "How evnx scan works", slug: "reference/how-evnx-scan-works" },
      { label: "Prevent secret leaks", slug: "use-cases/prevent-secret-leaks" },
      { label: "CI/CD and cloud tokens", slug: "integrations/ci-cd-cloud-tokens" },
    ],
  },
  {
    slug: "ai-agents",
    name: "AI agents",
    title: "evnx for AI coding agents",
    pitch: "Let an agent run your app without ever reading your .env.",
    problems: [
      {
        title: "Agents read files, including .env",
        body: "Anything in the working directory can end up in a model's context.",
      },
      {
        title: "Agents write code that hardcodes a key",
        body: "A pasted value in a generated file is an easy thing to commit by accident.",
      },
      {
        title: "No stable way to check env state",
        body: "An agent needs to know which keys exist without being shown their values.",
      },
    ],
    commands: [
      { cmd: "evnx parse", note: "List line, key and flags from a .env. It never prints a value.", guide: "commands/parse" },
      { cmd: "evnx run -- npm test", note: "Run a command with variables in its environment, not in the arguments.", guide: "commands/run" },
      { cmd: "evnx scan --staged", note: "Check what the agent staged before it commits.", guide: "commands/scan" },
      { cmd: "evnx validate --format json", note: "Machine-readable findings an agent can act on.", guide: "commands/validate" },
    ],
    docs: [
      { label: "AI coding agents", slug: "use-cases/ai-coding-agents" },
      { label: "Agent skills", slug: "integrations/agent-skills" },
      { label: "Prevent secret leaks", slug: "use-cases/prevent-secret-leaks" },
      { label: "Quick start", slug: "getting-started/quick-start" },
    ],
  },
];

export function getPersona(slug: string): Persona | undefined {
  return personas.find((p) => p.slug === slug);
}
