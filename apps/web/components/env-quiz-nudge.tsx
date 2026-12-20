import { KenlyQuiz } from "@evnx/mdx/kenly-quiz";

/**
 * The corner card that offers Kenly's .env quiz on evnx.dev (landing page and
 * blog posts). It appears 5 seconds after the quiz loads; closing it or taking
 * the quiz keeps it away for 30 days, "Don't show again" for good — remembered
 * per visitor in their own browser, shared by every page that shows it.
 *
 * The quiz is about .env files in general, so it suits visitors who don't know
 * evnx yet; evnx is then recommended after the result (the evnx workspace's
 * Hosting page on kenly.dev sets that card).
 */
export function EnvQuizNudge() {
  return (
    <KenlyQuiz
      quiz="kenly/env-and-secrets"
      mode="nudge"
      delay={5}
      teaser="How well do you know .env files?"
    />
  );
}
