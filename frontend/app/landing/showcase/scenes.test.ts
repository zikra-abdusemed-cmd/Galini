import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { Act } from "./kit";
import { initial, posters, sampleHash, sampleText, sceneIds, scripts, type SceneState } from "./scenes";

describe("Galini showcase", () => {
  it.each(sceneIds)("ends the %s script on its reduced-motion poster", async (id) => {
    let state = { ...initial };
    const targets: unknown[] = [];
    const apply: Act<SceneState>["put"] = (patch) => {
      state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
    };
    const act: Pick<Act<SceneState>, "click" | "mark" | "put" | "set" | "type" | "wait"> = {
      click: async (target) => { targets.push(target); },
      mark: () => {},
      put: apply,
      set: async (patch) => { apply(patch); },
      type: async (key, text) => { apply({ [key]: text }); },
      wait: async () => {},
    };
    await scripts[id](act as Act<SceneState>);
    expect(state).toEqual(posters[id]);
    expect(targets.length).toBeGreaterThan(1);
  });

  it("displays the actual digest of the fictional note", () => {
    expect(createHash("sha256").update(sampleText, "utf8").digest("hex")).toBe(sampleHash);
  });
});
