"use client";

import Link from "next/link";
import { ArrowRight, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import PreviewStage, { previews } from "./PreviewStage";
import { sceneIds, type SceneId } from "./scenes";

export default function ProductShowcase() {
  const [id, setId] = useState<SceneId>("guidance");
  const [run, setRun] = useState(0);
  const [mode, setMode] = useState<"idle" | "play" | "result">("idle");
  useEffect(() => {
    const requested = new URLSearchParams(location.search).get("showcase");
    const scene = sceneIds.find((value) => value === requested);
    if (scene) setId(scene);
  }, []);
  const feature = previews[id];
  return <section className="gp-showcase" id="product-showcase" aria-labelledby="product-showcase-title" lang="en">
    <div className="gp-shell">
      <div className="gp-intro">
        <p className="gp-eyebrow">Product walkthroughs</p>
        <h2 id="product-showcase-title">See Galini in action.</h2>
        <p>Illustrative previews with fictional data. Nothing is uploaded, saved, or sent.</p>
      </div>
      <div className="gp-picker" role="group" aria-label="Choose a product preview">
        {sceneIds.map((value) => {
          const item = previews[value];
          const Icon = item.icon;
          return <button key={value} type="button" aria-pressed={id === value} onClick={() => {
            if (id !== value) { setId(value); setMode("idle"); }
          }}><Icon size={18} aria-hidden="true" />{item.title}</button>;
        })}
      </div>
      <div className="gp-controls">
        <p>{feature.summary}</p>
        <div className="gp-playback" role="group" aria-label="Playback controls">
          <button type="button" onClick={() => { setMode("play"); setRun((n) => n + 1); }}><RotateCcw size={16} aria-hidden="true" /> {mode === "play" ? "Replay" : "Play preview"}</button>
          <button type="button" onClick={() => setMode("result")} aria-pressed={mode === "result"}>Show result</button>
        </div>
      </div>
      <div className="gp-display" data-preview={id}>
        <PreviewStage key={`${id}-${mode}-${run}`} id={id} mode={mode} />
      </div>
      <div className="gp-caption"><p>{feature.result}</p><Link href={feature.path} prefetch={false}>Open {feature.title}<ArrowRight size={17} aria-hidden="true" /></Link></div>
    </div>
  </section>;
}
