import type { Key } from "@/lib/i18n";
import type { Guidance } from "./session";

const ACTIONS = new Set(["actions", "evidence", "account_security"]);

export function GuidanceAnswer({ answer, disclaimer, t }: {
  answer: Guidance;
  disclaimer: string;
  t: (key: Key) => string;
}) {
  const sections = answer.sections ?? [];
  const safety = sections.filter((section) => section.id === "immediate_safety");
  const actions = sections.filter((section) => ACTIONS.has(section.id));
  const information = sections.filter((section) => section.id !== "immediate_safety" && !ACTIONS.has(section.id));
  const notice = answer.disclaimer || disclaimer;
  const groups = [
    { label: "guidance.safety", sections: safety },
    { label: "guidance.actions", sections: actions },
    { label: "guidance.information", sections: information },
  ] as const;

  return (
    <article aria-labelledby="guidance-answer-title" className="min-w-0 space-y-4 rounded-card border border-line bg-surface p-4 [overflow-wrap:anywhere] sm:p-5">
      <h2 id="guidance-answer-title" className="text-lg font-semibold">{t("guidance.answer")}</h2>
      {sections.length ? (
        <>
          {answer.intro && <p lang="en" className="text-sm leading-6">{answer.intro}</p>}
          {groups.map((group) => group.sections.length > 0 && (
            <section key={group.label} className={`space-y-3 border-l-2 pl-3 ${group.label === "guidance.safety" ? "border-brand" : "border-line"}`}>
              <h3 className="text-sm font-semibold">{t(group.label)}</h3>
              {group.sections.map((section) => (
                <div key={section.id} lang="en" className="space-y-1">
                  <h4 className="text-sm font-medium">{section.title}</h4>
                  <p className="whitespace-pre-wrap text-sm leading-6">{section.body}</p>
                </div>
              ))}
            </section>
          ))}
        </>
      ) : (
        <p lang="en" className="whitespace-pre-wrap text-sm leading-6">{answer.content}</p>
      )}
      {!!answer.sources?.length && (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-3 font-medium">{t("guidance.sources")}</summary>
          <ul lang="en" className="list-disc space-y-1 pl-5 text-muted">
            {answer.sources.map((source) => <li key={source.id}>{source.title}</li>)}
          </ul>
        </details>
      )}
      {notice && (sections.length > 0 || !answer.content.includes(notice)) && (
        <p lang="en" className="border-t border-line pt-3 text-xs leading-5 text-muted">{notice}</p>
      )}
    </article>
  );
}
