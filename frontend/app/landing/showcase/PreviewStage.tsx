"use client";

import { BookOpen, ChevronRight, FileText, HeartHandshake, ListChecks, LockKeyhole, MessageCircle, Plus, ShieldCheck } from "lucide-react";
import {
  Badge, Button, Check, Collapse, Field, Meter, Phone, Roll, Row, Stage, States, Stream, Window, type LookTokens,
} from "./kit";
import { answer, categories, initial, posters, question, resources, sampleFile, sampleHash, scripts, tasks, type SceneId, type SceneState } from "./scenes";
import "./showcase.css";

export const previews = {
  guidance: { title: "Get Guidance", path: "/guidance", summary: "Choose a situation, ask a question, and read a suggested next step.", result: "The preview suggests keeping original messages and notes only if it is safe to do so.", icon: BookOpen },
  vault: { title: "Evidence Vault", path: "/evidence", summary: "Upload a fictional note and check its digital fingerprint.", result: "The sample file’s SHA-256 signature matches. This shows file integrity, not authenticity or legal admissibility.", icon: LockKeyhole },
  support: { title: "Find Support", path: "/support-directory", summary: "Browse service categories and open a fictional resource.", result: "A fictional counseling listing opens. It has no contact details and is not a referral.", icon: HeartHandshake },
  plan: { title: "Safety Plan", path: "/safety-plan", summary: "Check off steps and see the plan’s progress change.", result: "Two sample steps are complete. The third remains open.", icon: ListChecks },
} as const;
const tokens: LookTokens = {
  "--ss-accent": "var(--color-pink-700)", "--ss-accent-2": "var(--color-pink-600)",
  "--ss-accent-soft": "var(--color-pink-50)", "--ss-accent-text": "var(--color-pink-700)",
  "--ss-surface": "var(--color-background)", "--ss-canvas": "var(--color-beige-50)",
  "--ss-chrome": "var(--color-beige-100)", "--ss-well": "var(--color-beige-100)",
  "--ss-raised": "var(--color-background)", "--ss-line": "var(--color-border)",
  "--ss-line-faint": "var(--color-border)", "--ss-text-strong": "var(--color-text)",
  "--ss-text": "var(--color-text)", "--ss-text-faint": "var(--color-text-muted)",
  "--ss-icon": "var(--color-pink-700)", "--ss-icon-faint": "var(--color-text-muted)",
  "--ss-success": "var(--color-success)", "--ss-success-text": "var(--color-success)",
  "--ss-radius-window": "15px", "--ss-font": "system-ui, sans-serif",
};

function Guidance({ s }: { s: SceneState }) {
  return <div className="gp-columns">
    <div className="gp-block">
      <div className="gp-label">Choose a situation</div>
      <div className="gp-segments">
        <Button data-target="scenario" variant={s.scenario ? "primary" : "secondary"}>Online harassment</Button>
        <Button variant="secondary">Account safety</Button>
      </div>
      <Field label="Your question" value={s.sent ? question : s.draft} focused={s.focus} placeholder="Describe the situation" box={{ "data-target": "question" }} />
      <div className="gp-actions"><Button data-target="send" variant="primary">Get guidance</Button></div>
    </div>
    <div className="gp-block gp-result">
      <div className="gp-kicker"><MessageCircle size={16} /> Guidance response</div>
      <States align="start" value={s.words ? "answer" : s.sent ? "thinking" : "ready"} states={{
        ready: <div className="gp-muted">Choose a situation to start.</div>,
        thinking: <div className="gp-muted">Preparing guidance…</div>,
        answer: <Stream text={answer} count={s.words} className="gp-stream" />,
      }} />
    </div>
  </div>;
}

function Vault({ s }: { s: SceneState }) {
  const verified = s.fileStep === 5;
  const uploaded = s.fileStep >= 3;
  return <div className="gp-columns">
    <div className="gp-block">
      <div className="gp-actions"><Button data-target="add" variant="primary" icon={<Plus size={16} />}>Add evidence</Button></div>
      <div className="gp-label">Documents</div>
      <div className="gp-list">
        <Row lead={<FileText size={16} />} title={sampleFile} subtitle={uploaded ? "Sample note · Uploaded" : "Fictional sample file"} data-target="sample" data-cursor="pointer" selected={s.fileStep > 0} pad={10} />
        <Row lead={<FileText size={16} />} title="example-timeline.txt" subtitle="Sample note" pad={10} />
      </div>
    </div>
    <div className="gp-block gp-result">
      <div className="gp-kicker"><ShieldCheck size={16} /> SHA-256 verification</div>
      <div className="gp-status"><Check size={19} on={verified} pending={s.fileStep === 4} /><Roll variant="fade">{verified ? "Hash matches" : s.fileStep === 4 ? "Checking hash…" : s.fileStep === 2 ? "Uploading sample…" : uploaded ? "Ready to verify" : "No check run yet"}</Roll></div>
      <Meter value={s.upload} tone={verified ? "success" : "accent"} />
      <States align="start" value={verified ? "match" : "waiting"} states={{
        match: <span className="gp-hash">{sampleHash}</span>,
        waiting: <span className="gp-muted">Comparison uses the sample note.</span>,
      }} />
      <div className="gp-actions"><Button data-target="verify" variant="secondary">Verify integrity</Button></div>
    </div>
  </div>;
}

function Support({ s }: { s: SceneState }) {
  const selected = resources[s.selected];
  return <div className="gp-columns">
    <div className="gp-block">
      <div className="gp-label">Browse categories</div>
      <div className="gp-segments">{categories.map((category) => <Button key={category} size="small" data-target={`category-${category}`} variant={s.category === category ? "primary" : "secondary"}>{category}</Button>)}</div>
      <div className="gp-list">
        {resources.map((item, i) => <Collapse key={item.name} open={s.category === "All" || s.category === item.type}><Row data-target={`resource-${i}`} data-cursor="pointer" title={item.name} lead={<HeartHandshake size={16} />} subtitle={item.type} selected={s.selected === i} pad={9}><ChevronRight size={16} /></Row></Collapse>)}
      </div>
    </div>
    <div className="gp-block gp-result">
      <div className="gp-kicker"><HeartHandshake size={16} /> Resource details</div>
      <States align="start" value={selected ? "open" : "closed"} states={{
        closed: <div className="gp-muted">Browse a category to find a resource.</div>,
        open: <div className="gp-resource"><div className="gp-label">{selected?.name ?? resources[0].name}</div><div>{selected?.description ?? resources[0].description}</div><Badge tone="accent">Fictional listing</Badge></div>,
      }} />
    </div>
  </div>;
}

function Plan({ s }: { s: SceneState }) {
  return <div className="gp-columns gp-plan">
    <div className="gp-block">
      <div className="gp-label">My next steps</div>
      <div className="gp-list">{tasks.map((task, i) => <Row key={task} lead={<Check size={19} on={i < s.taskCount} />} title={task} subtitle={i < s.taskCount ? "Complete" : "Not started"} data-target={`task-${i}`} data-cursor="pointer" selected={i < s.taskCount} pad={11} />)}</div>
    </div>
    <div className="gp-block gp-result">
      <div className="gp-kicker"><ListChecks size={16} /> Plan progress</div>
      <div className="gp-progress"><Roll>{String(s.taskCount)}</Roll><span>of {tasks.length} complete</span></div>
      <Meter value={s.taskCount / tasks.length} />
      <div className="gp-muted">Choose steps at your own pace.</div>
    </div>
  </div>;
}
const views = { guidance: Guidance, vault: Vault, support: Support, plan: Plan };

export default function PreviewStage({ id, mode }: { id: SceneId; mode: "idle" | "play" | "result" }) {
  const View = views[id];
  const { title, path } = previews[id];
  const FeatureIcon = previews[id].icon;
  return <div className="gp-stage-slot" aria-hidden="true" inert>
    <Stage
      width={820} height={326} compact={{ below: 655, width: 358, height: 440 }}
      initial={initial} poster={mode === "idle" ? initial : posters[id]} script={mode === "play" ? scripts[id] : undefined} play="on-request"
      cursor={mode === "play" ? { at: { wide: { x: 765, y: 300 }, compact: { x: 325, y: 416 } }, ripple: true } : undefined}
      tokens={tokens} fidelity="realistic" className="gp-stage"
    >
      {(s, _, layout) => {
        const step = s.words ? 2 : s.scenario ? 1 : 0;
        const app = <div className="gp-app" data-layout={layout}>
          <div className="gp-toolbar"><span className="gp-feature"><FeatureIcon size={17} />{title}</span><Badge tone="accent">Preview</Badge></div>
          {id === "guidance" && <div className="gp-steps">
            {["Choose", "Ask", "Read"].map((label, index) => <span key={label} data-current={mode !== "idle" && step === index ? "" : undefined}>{label}</span>)}
          </div>}
          <View s={s} />
        </div>;
        return layout === "compact"
          ? <Phone width={326} frame="soft" wallpaper="var(--color-background)" className="gp-phone">{app}</Phone>
          : <Window url={`Galini ${path}`} chrome="card" className="gp-window">{app}</Window>;
      }}
    </Stage>
  </div>;
}
