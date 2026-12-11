import type { Act } from "./kit";

export const sceneIds = ["guidance", "vault", "support", "plan"] as const;
export type SceneId = (typeof sceneIds)[number];
export const question = "How can I document unwanted messages?";
export const answer = "If it is safe to do so, keep the original messages and note their dates. Use a private device to store a copy. You can decide later whether to share it.";
export const sampleFile = "sample-message-note.txt";
// SHA-256 of the fictional sample's exact UTF-8 bytes (no newline).
export const sampleText = "Fictional example: a note about an unwanted message.";
export const sampleHash = "4451205af436faaf66b05f6d60ef7e332c82e82017a326dda6ed8ce811f75ea2";
export const tasks = ["Identify a trusted person", "Choose a safer device", "Review my support options"] as const;
export const resources = [
  { name: "Example listening service", type: "Counseling", description: "Illustrative emotional support and one-to-one listening." },
  { name: "Example legal information desk", type: "Legal", description: "Illustrative information on options and questions to take to an adviser." },
  { name: "Example safety planning service", type: "Practical help", description: "Illustrative information about planning for safer next steps." },
] as const;
export const categories = ["All", "Counseling", "Legal", "Practical help"] as const;

export type SceneState = {
  scenario: boolean; draft: string; focus: boolean; sent: boolean; words: number;
  fileStep: number; upload: number; category: (typeof categories)[number]; selected: number; taskCount: number;
};
export const initial: SceneState = {
  scenario: false, draft: "", focus: false, sent: false, words: 0,
  fileStep: 0, upload: 0, category: "All", selected: -1, taskCount: 0,
};

export const posters: Record<SceneId, SceneState> = {
  guidance: { ...initial, scenario: true, sent: true, words: answer.split(" ").length },
  vault: { ...initial, fileStep: 5, upload: 1 },
  support: { ...initial, category: "Counseling", selected: 0 },
  plan: { ...initial, taskCount: 2 },
};

// A press is authored by the kit, not dispatched to a real control or service.
const scripts: Record<SceneId, (a: Act<SceneState>) => Promise<void>> = {
  async guidance(a) {
    await a.wait(650); a.mark("scenario"); await a.click("scenario");
    await a.set({ scenario: true });
    await a.wait(430); a.mark("question"); await a.click("question");
    await a.set({ focus: true }); await a.type("draft", question, { interval: 45 });
    await a.wait(550); a.mark("send"); await a.click("send");
    await a.set({ sent: true, focus: false, draft: "" });
    await a.wait(950); a.mark("reply");
    for (let i = 1; i <= posters.guidance.words; i++) {
      a.put({ words: i });
      await a.wait(52);
    }
    await a.wait(3200);
  },
  async vault(a) {
    await a.wait(650); a.mark("add"); await a.click("add");
    await a.set({ fileStep: 1 });
    await a.wait(700); a.mark("upload"); await a.click("sample");
    await a.set({ fileStep: 2 });
    for (const upload of [0.18, 0.45, 0.71, 1]) { await a.set({ upload }); await a.wait(440); }
    await a.set({ fileStep: 3 });
    await a.wait(650); a.mark("verify"); await a.click("verify");
    await a.set({ fileStep: 4 }); await a.wait(880);
    a.mark("match"); await a.set({ fileStep: 5 }); await a.wait(3200);
  },
  async support(a) {
    await a.wait(650); a.mark("legal"); await a.click("category-Legal");
    await a.set({ category: "Legal" }); await a.wait(1000);
    a.mark("counseling"); await a.click("category-Counseling");
    await a.set({ category: "Counseling" }); await a.wait(1000);
    a.mark("resource"); await a.click("resource-0");
    await a.set({ selected: 0 }); await a.wait(4200);
  },
  async plan(a) {
    await a.wait(850); a.mark("trusted-person"); await a.click("task-0");
    await a.set({ taskCount: 1 }); await a.wait(1250);
    a.mark("safer-device"); await a.click("task-1");
    await a.set({ taskCount: 2 }); await a.wait(4300);
  },
};

export { scripts };
