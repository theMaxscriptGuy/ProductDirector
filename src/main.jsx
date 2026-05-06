import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Camera,
  CheckCircle2,
  Clapperboard,
  Copy,
  Download,
  FileImage,
  Film,
  Hand,
  ImagePlus,
  KeyRound,
  Layers3,
  LoaderCircle,
  Play,
  Sparkles,
  Trash2,
  Upload,
  Wand2
} from "lucide-react";
import "./styles.css";

const GEMINI_IMAGE_MODEL = "gemini-3-pro-image-preview";

const DEFAULT_SHOTS = [
  {
    id: "intro",
    title: "Product Introduction",
    icon: Camera,
    duration: 3,
    intent:
      "Introduce the product itself with a restrained product-commercial beauty reveal while preserving the prepared set. This shot must not show the product already in full use or at the final payoff.",
    directorBrief:
      "Choose one clean product-introduction idea that fits the object and set: empty mark to product placed by hands, product sliding into its hero mark, packaging opened to reveal product, or a subtle product-only reveal. The intro must show what the product is. Do not show final results, final serving, completed transformation, heavy contents, or the product already completing its use.",
    creativeOptions:
      "Examples: start with the dressed set before the product enters, end with hands placing the product; start with the product just outside frame, end with it centered on its mark; start with closed packaging, end with the product revealed. If the product is already visible in the start frame, end with only subtle hand placement or hero alignment, not the final use payoff.",
    startState:
      "Director-selected intro start state. The set is already dressed and locked. The product or its immediate use-state has not yet been introduced in the final way.",
    endState:
      "Director-selected intro end state. The product is now introduced clearly as the hero object, clean and mostly unused. It may be newly placed, aligned, revealed, opened, touched by hands, or shown in its simplest ready state, but it must not show a completed use result.",
    movement: "Locked-off or gently motivated product reveal, no shape changes to the product.",
    frameRule:
      "Only the product and hands directly placing or presenting it may change. Do not add final contents, final results, completed transformations, or usage payoff in shot 1."
  },
  {
    id: "use",
    title: "Product In Use",
    icon: Sparkles,
    duration: 4,
    intent:
      "Continue from the introduced product and show the product entering use, with or without human interaction. This is the first place where product-adjacent contents or active use may appear.",
    directorBrief:
      "Choose a continuation beat that naturally follows the intro. The product and its direct use items may change; the dressed set must stay coherent. Across different shots, the camera angle may change, but within this shot the start and end frames must share the same composition.",
    creativeOptions:
      "Examples: start with the introduced product, end with the first active use state; start with contents/components/accessories being added, end with a more complete prepared state; start with the product ready, end with it being lifted, opened, activated, worn, applied, poured, assembled, connected, or moved toward use. Never move from a more complete state to a less complete or reset state.",
    startState:
      "Director-selected use start state. The product starts from shot 1's introduced state or the next simplest preparation state. If contents, accessories, configuration, or user input appear, they must be less complete than the end state.",
    endState:
      "Director-selected use end state. The product advances forward into a more complete active use state, such as contents added, accessories attached, product activated, product lifted or moved toward use, assembly advanced, application begun, configuration changed, or prepared-but-not-final payoff state.",
    movement: "Purposeful action beat, ending on the benefit or result of use.",
    frameRule:
      "Add only functionally relevant contents, accessories, props, hands, or tools. The action must progress forward, never remove preparation or setup progress. Large, flexible, heavy, hot, delicate, or awkward items must be handled plausibly with appropriate support."
  },
  {
    id: "human",
    title: "Human Interaction",
    icon: Hand,
    duration: 4,
    intent:
      "Show a more tactile human interaction or payoff moment, with professional product-commercial framing and controlled action.",
    directorBrief:
      "Choose a close interaction or payoff that makes the product feel useful and desirable. This can be the same camera angle or a closer/ wider angle than prior shots, but the set remains dressed as the same world.",
    creativeOptions:
      "Examples: start close on a product detail while a person interacts with it, end wider with the benefit visible; start with hands using, opening, applying, pressing, holding, serving, wearing, or adjusting the product, end with a clear human payoff moment. Choose the interaction that best fits the uploaded product.",
    startState:
      "Director-selected interaction start state. Product, hands, and direct use items are staged for the tactile action.",
    endState:
      "Director-selected interaction end state. Human action creates the payoff while preserving product identity and the set's object positions.",
    movement: "Pick up, place, pour, press, open, hold, or demonstrate with controlled motion.",
    frameRule:
      "Hands must not obscure important product identifiers unless the shot purpose requires it."
  }
];

const AGENTS = [
  {
    name: "Product Identity Guard",
    role: "Locks product fidelity",
    output: "Immutable product traits, protected labels, materials, silhouette, color, scale, and no-change rules."
  },
  {
    name: "Scene Continuity Scout",
    role: "Reads placement context",
    output: "Environment, surface, lighting, surrounding objects, camera angle, and continuity constraints."
  },
  {
    name: "Shot Director",
    role: "Builds 3-4 video beats",
    output: "Intro, usage, and human interaction shots capped at 10-12 seconds total."
  },
  {
    name: "Gemini Nano Banana Pro",
    role: "Generates start/end frame images",
    output: "Reference-aware first-frame and last-frame images for each shot using Gemini 3 Pro Image Preview."
  },
  {
    name: "Veo 3.1 Cinematographer",
    role: "Creates video prompts",
    output: "Short motion prompts using the generated first/last frames as anchors."
  },
  {
    name: "Continuity QA",
    role: "Checks drift",
    output: "Risk notes for product changes, scene mismatch, timing, impossible motion, or identity loss."
  }
];

const PRODUCT_HINTS = [
  "brand marks",
  "label text",
  "silhouette",
  "material finish",
  "color palette",
  "scale",
  "texture",
  "handle/lid/buttons",
  "packaging edges"
];

const STORY_STAGE_RULES = {
  intro:
    "Sequence stage 1 - PRODUCT INTRODUCTION ONLY. Show what the product is. The end frame may introduce, place, center, reveal, unbox, align, or present the clean product, but it must not show the final result, final serving, final transformation, completed application, or full product use. For any product category, shot 1 should end with the product clearly introduced, not with the full payoff.",
  use:
    "Sequence stage 2 - PRODUCT IN USE. Start from shot 1's introduced product state and progress forward. The first frame must be earlier/simpler than the last frame. Now the product may receive product-adjacent contents, accessories, components, hands, inputs, settings, motion, activation, assembly, application, wearing, opening, pouring, or another category-appropriate use. Do not remove preparation, contents, accessories, configuration, or progress from first frame to last frame. Do not skip backwards to an empty/reset product if shot 1 already established a more advanced state.",
  human:
    "Sequence stage 3 - HUMAN INTERACTION / PAYOFF. Start from shot 2's use state. Show hands or a person interacting with the product, such as cutting, serving, picking up, placing, holding, opening, pressing, pouring, or revealing the benefit.",
  beauty:
    "Optional sequence stage 4 - FINAL BEAUTY HOLD. Preserve the established final product state and create a polished end frame without rearranging the set."
};

function App() {
  const [productName, setProductName] = useState("");
  const [sceneImage, setSceneImage] = useState(null);
  const [sceneJsonOverride, setSceneJsonOverride] = useState("");
  const [views, setViews] = useState([]);
  const [extraRequirement, setExtraRequirement] = useState("");
  const [geminiKey, setGeminiKey] = useState("");
  const [shotCount, setShotCount] = useState(3);
  const [selectedShot, setSelectedShot] = useState("intro");
  const [shotFrames, setShotFrames] = useState({});
  const [frameJobs, setFrameJobs] = useState({});

  const productLabel = productName.trim() || "the product";
  const selectedShots = useMemo(() => {
    const shots = DEFAULT_SHOTS.slice(0, shotCount);
    if (shotCount === 4) {
      return [
        ...shots,
        {
          id: "beauty",
          title: "Final Beauty Hold",
          icon: Film,
          duration: 1.5,
          intent:
            "End with a polished product-forward hold in the same context, suitable for packshot or CTA overlay.",
          directorBrief:
            "Create a short final hold that feels like the natural end of the sequence, not a new set.",
          creativeOptions:
            "Examples: final product beauty hold, hands leaving the product in hero position, clean product plus final use-state.",
          startState:
            "The product is already present in the same established position with the scene fully continuous.",
          endState:
            "The product remains present in a clean final hold with only subtle polish changes such as steadier framing or tidier highlight, not a rearranged scene.",
          movement: "Tiny settling motion with stable product framing.",
          frameRule:
            "Product remains fully visible and identical. Keep the scene tidy without making it feel like a different location."
        }
      ];
    }
    return shots;
  }, [shotCount]);

  const totalDuration = selectedShots.reduce((sum, shot) => sum + shot.duration, 0);
  const sceneAnalysis = useMemo(
    () => buildSceneAnalysis({ productLabel, sceneImage, extraRequirement }),
    [productLabel, sceneImage, extraRequirement]
  );
  const sceneJsonText = sceneJsonOverride || JSON.stringify(sceneAnalysis.json, null, 2);
  const plan = useMemo(
    () =>
      buildPlan({
        productLabel,
        sceneJsonText,
        sceneAnalysisPrompt: sceneAnalysis.prompt,
        views,
        extraRequirement,
        shots: selectedShots
      }),
    [productLabel, sceneJsonText, sceneAnalysis.prompt, views, extraRequirement, selectedShots]
  );

  const currentShot = plan.shots.find((shot) => shot.id === selectedShot) || plan.shots[0];

  function handleFiles(event) {
    const files = Array.from(event.target.files || []);
    const mapped = files.map((file) => ({
      id: `${file.name}-${file.lastModified}-${Math.random().toString(16).slice(2)}`,
      name: file.name,
      url: URL.createObjectURL(file),
      file
    }));
    setViews((prev) => [...prev, ...mapped]);
  }

  function handleSceneImage(event) {
    const file = Array.from(event.target.files || [])[0];
    if (!file) return;
    setSceneImage({
      name: file.name,
      url: URL.createObjectURL(file),
      file,
      size: file.size,
      type: file.type || "image/*"
    });
    setSceneJsonOverride("");
  }

  function removeSceneImage() {
    setSceneImage(null);
    setSceneJsonOverride("");
  }

  function handleShotFrame(shotId, frameType, event) {
    const file = Array.from(event.target.files || [])[0];
    if (!file) return;
    setShotFrames((prev) => ({
      ...prev,
      [shotId]: {
        ...prev[shotId],
        [frameType]: {
          name: file.name,
          url: URL.createObjectURL(file),
          source: "manual_upload"
        }
      }
    }));
  }

  function removeShotFrame(shotId, frameType) {
    setShotFrames((prev) => ({
      ...prev,
      [shotId]: {
        ...prev[shotId],
        [frameType]: null
      }
    }));
  }

  function removeView(id) {
    setViews((prev) => prev.filter((view) => view.id !== id));
  }

  async function copyText(text) {
    await navigator.clipboard.writeText(text);
  }

  async function generateFrameImage(shot, frameType, anchorFrameOverride = null) {
    const prompt = frameType === "first" ? shot.firstFramePrompt : shot.lastFramePrompt;
    const jobKey = `${shot.id}-${frameType}`;
    const previousShot = shot.index > 1 ? plan.shots[shot.index - 2] : null;
    const previousShotEndFrame = previousShot ? shotFrames[previousShot.id]?.last : null;

    if (!geminiKey.trim()) {
      setFrameJobs((prev) => ({
        ...prev,
        [jobKey]: { status: "error", message: "Add a Gemini API key before generating frames." }
      }));
      return;
    }

    setFrameJobs((prev) => ({
      ...prev,
      [jobKey]: { status: "running", message: `Generating ${frameType} frame with Nano Banana Pro...` }
    }));

    try {
      const generated = await callGeminiImageGeneration({
        apiKey: geminiKey.trim(),
        prompt,
        sceneImage,
        productViews: views,
        anchorFrame:
          frameType === "last"
            ? anchorFrameOverride || shotFrames[shot.id]?.first
            : previousShotEndFrame || null,
        anchorKind:
          frameType === "last"
            ? "current-shot-start-frame"
            : previousShotEndFrame
              ? "previous-shot-end-frame"
              : "none"
      });

      const frame = {
        name: `${shot.id}-${frameType}-${GEMINI_IMAGE_MODEL}.png`,
        url: generated.url,
        source: GEMINI_IMAGE_MODEL
      };

      setShotFrames((prev) => ({
        ...prev,
        [shot.id]: {
          ...prev[shot.id],
          [frameType]: frame
        }
      }));
      setFrameJobs((prev) => ({
        ...prev,
        [jobKey]: { status: "done", message: "Generated by Gemini Nano Banana Pro." }
      }));
      return frame;
    } catch (error) {
      setFrameJobs((prev) => ({
        ...prev,
        [jobKey]: {
          status: "error",
          message: error instanceof Error ? error.message : "Frame generation failed."
        }
      }));
      return null;
    }
  }

  async function generateFramePair(shot) {
    const startFrame = await generateFrameImage(shot, "first");
    if (startFrame) {
      await generateFrameImage(shot, "last", startFrame);
    }
  }

  return (
    <main className="app-shell">
      <section className="workspace">
        <aside className="input-panel" aria-label="Product inputs">
          <div className="brand-row">
            <div className="brand-mark">
              <Clapperboard size={22} />
            </div>
            <div>
              <p className="eyebrow">Multi-agent workflow</p>
              <h1>Product Director</h1>
            </div>
          </div>

          <label className="field">
            <span>Product name</span>
            <input
              value={productName}
              onChange={(event) => setProductName(event.target.value)}
              placeholder="e.g. non-stick pan, perfume bottle, sneaker"
            />
          </label>

          <label className="upload-zone scene-upload">
            <input accept="image/*" type="file" onChange={handleSceneImage} />
            {sceneImage ? (
              <img src={sceneImage.url} alt={sceneImage.name} />
            ) : (
              <>
                <Upload size={22} />
                <span>Add existing scene context image</span>
              </>
            )}
          </label>

          {sceneImage && (
            <div className="scene-file">
              <span>{sceneImage.name}</span>
              <button type="button" onClick={removeSceneImage} aria-label={`Remove ${sceneImage.name}`}>
                <Trash2 size={15} />
              </button>
            </div>
          )}

          <label className="upload-zone">
            <input multiple accept="image/*" type="file" onChange={handleFiles} />
            <Upload size={22} />
            <span>Add product reference views</span>
          </label>

          <div className="view-grid">
            {views.length === 0 ? (
              <div className="empty-state">
                <FileImage size={20} />
                <span>Front, side, detail, or in-scene references appear here.</span>
              </div>
            ) : (
              views.map((view) => (
                <figure className="thumb" key={view.id}>
                  <img src={view.url} alt={view.name} />
                  <button type="button" onClick={() => removeView(view.id)} aria-label={`Remove ${view.name}`}>
                    <Trash2 size={15} />
                  </button>
                </figure>
              ))
            )}
          </div>

          <div className="control-row">
            <span>Shots</span>
            <div className="segmented" aria-label="Shot count">
              {[3, 4].map((count) => (
                <button
                  className={shotCount === count ? "active" : ""}
                  key={count}
                  type="button"
                  onClick={() => setShotCount(count)}
                >
                  {count}
                </button>
              ))}
            </div>
          </div>

          <label className="field">
            <span>Director notes</span>
            <textarea
              value={extraRequirement}
              onChange={(event) => setExtraRequirement(event.target.value)}
              placeholder="Optional: avoid faces, premium mood, keep shelf items, show pouring, add steam, preserve packaging..."
              rows={4}
            />
          </label>

          <label className="field api-field">
            <span>Gemini API key</span>
            <div>
              <KeyRound size={17} />
              <input
                value={geminiKey}
                onChange={(event) => setGeminiKey(event.target.value)}
                placeholder="Used locally for Nano Banana Pro frame generation"
                type="password"
              />
            </div>
          </label>
        </aside>

        <section className="output-panel" aria-label="Generated workflow">
          <header className="topbar">
            <div>
              <p className="eyebrow">Storyboard package</p>
              <h2>{productLabel}</h2>
            </div>
            <div className="duration-pill">
              <Play size={16} />
              {totalDuration}s total
            </div>
          </header>

          <section className="agent-strip" aria-label="Agents">
            {AGENTS.map((agent, index) => (
              <article className="agent-card" key={agent.name}>
                <div className="agent-number">{index + 1}</div>
                <h3>{agent.name}</h3>
                <p>{agent.role}</p>
              </article>
            ))}
          </section>

          <section className="brief-band">
            <div>
              <h3>Product Lock</h3>
              <p>{plan.productLock}</p>
            </div>
            <div>
              <h3>Scene Continuity</h3>
              <p>{plan.sceneContinuity}</p>
            </div>
          </section>

          <section className="scene-json-panel">
            <div className="scene-json-header">
              <div>
                <p className="eyebrow">Scene image to JSON</p>
                <h3>Structured Context</h3>
              </div>
              <button type="button" className="icon-button" onClick={() => copyText(sceneJsonText)} aria-label="Copy scene JSON">
                <Copy size={17} />
              </button>
            </div>
            <textarea
              value={sceneJsonText}
              onChange={(event) => setSceneJsonOverride(event.target.value)}
              rows={12}
              spellCheck="false"
              aria-label="Structured scene JSON"
            />
            <PromptBlock
              title="Gemini Scene JSON Extraction Prompt"
              icon={Wand2}
              text={sceneAnalysis.prompt}
              onCopy={copyText}
            />
          </section>

          <section className="shot-layout">
            <nav className="shot-tabs" aria-label="Shot selector">
              {plan.shots.map((shot) => {
                const Icon = shot.icon;
                return (
                  <button
                    className={selectedShot === shot.id ? "active" : ""}
                    key={shot.id}
                    type="button"
                    onClick={() => setSelectedShot(shot.id)}
                  >
                    <Icon size={17} />
                    <span>{shot.title}</span>
                    <small>{shot.duration}s</small>
                  </button>
                );
              })}
            </nav>

            <article className="shot-detail">
              <div className="shot-heading">
                <div>
                  <p className="eyebrow">Shot {currentShot.index}</p>
                  <h3>{currentShot.title}</h3>
                </div>
                <button type="button" className="icon-button" onClick={() => copyText(currentShot.combinedPrompt)} aria-label="Copy shot package">
                  <Copy size={17} />
                </button>
              </div>

              <div className="mini-grid">
                <div>
                  <span>Objective</span>
                  <p>{currentShot.intent}</p>
                </div>
                <div>
                  <span>Motion</span>
                  <p>{currentShot.movement}</p>
                </div>
                <div>
                  <span>Continuity Rule</span>
                  <p>{currentShot.frameRule}</p>
                </div>
              </div>

              <div className="director-card">
                <span>Director Brief</span>
                <p>{currentShot.directorBrief}</p>
                <small>{currentShot.creativeOptions}</small>
              </div>

              <div className="director-card story-card">
                <span>Story Chain Rule</span>
                <p>{currentShot.storyChain}</p>
              </div>

              <div className="delta-grid">
                <div>
                  <span>Start Frame State</span>
                  <p>{currentShot.startState}</p>
                </div>
                <div>
                  <span>End Frame State</span>
                  <p>{currentShot.endState}</p>
                </div>
              </div>

              <PromptBlock title="Gemini First Frame" icon={ImagePlus} text={currentShot.firstFramePrompt} onCopy={copyText} />
              <PromptBlock title="Gemini Last Frame" icon={Layers3} text={currentShot.lastFramePrompt} onCopy={copyText} />
              <FramePair
                frames={shotFrames[currentShot.id] || {}}
                jobs={frameJobs}
                shot={currentShot}
                onGenerate={generateFrameImage}
                onGeneratePair={generateFramePair}
                onChange={handleShotFrame}
                onRemove={removeShotFrame}
              />
              <PromptBlock title="Veo 3.1 Video Prompt" icon={Wand2} text={currentShot.videoPrompt} onCopy={copyText} />
            </article>
          </section>

          <section className="qa-band">
            <h3>Continuity QA Checklist</h3>
            <div className="qa-grid">
              {plan.qa.map((item) => (
                <div className="qa-item" key={item}>
                  <CheckCircle2 size={17} />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </section>
        </section>
      </section>
    </main>
  );
}

function PromptBlock({ title, icon: Icon, text, onCopy }) {
  return (
    <section className="prompt-block">
      <div className="prompt-title">
        <div>
          <Icon size={18} />
          <h4>{title}</h4>
        </div>
        <button type="button" className="icon-button" onClick={() => onCopy(text)} aria-label={`Copy ${title}`}>
          <Copy size={16} />
        </button>
      </div>
      <p>{text}</p>
    </section>
  );
}

function FramePair({ shot, frames, jobs, onGenerate, onGeneratePair, onChange, onRemove }) {
  return (
    <section className="frame-pair">
      <div className="frame-pair-header">
        <div>
          <ImagePlus size={18} />
          <h4>Gemini Nano Banana Pro Frame Images</h4>
        </div>
        <button type="button" className="generate-pair-button" onClick={() => onGeneratePair(shot)}>
          <Wand2 size={16} />
          Generate Pair
        </button>
      </div>
      <div className="frame-grid">
        <FrameSlot
          frame={frames.first}
          frameType="first"
          job={jobs[`${shot.id}-first`]}
          label="Start Frame Image"
          shot={shot}
          onGenerate={onGenerate}
          onChange={onChange}
          onRemove={onRemove}
        />
        <FrameSlot
          frame={frames.last}
          frameType="last"
          job={jobs[`${shot.id}-last`]}
          label="End Frame Image"
          shot={shot}
          onGenerate={onGenerate}
          onChange={onChange}
          onRemove={onRemove}
        />
      </div>
    </section>
  );
}

function FrameSlot({ shot, frame, frameType, job, label, onGenerate, onChange, onRemove }) {
  const isRunning = job?.status === "running";

  return (
    <div className="frame-slot">
      <div className="frame-slot-top">
        <span>{label}</span>
        <div>
          <button type="button" onClick={() => onGenerate(shot, frameType)} aria-label={`Generate ${label}`} disabled={isRunning}>
            {isRunning ? <LoaderCircle className="spin" size={15} /> : <Wand2 size={15} />}
          </button>
          {frame && (
            <a className="frame-action" href={frame.url} download={frame.name || `${shot.id}-${frameType}.png`} aria-label={`Download ${label}`}>
              <Download size={15} />
            </a>
          )}
          {frame && (
            <button type="button" onClick={() => onRemove(shot.id, frameType)} aria-label={`Remove ${label}`}>
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>
      <label className={`frame-upload ${frame ? "has-image" : ""}`}>
        <input accept="image/*" type="file" onChange={(event) => onChange(shot.id, frameType, event)} />
        {frame ? (
          <img src={frame.url} alt={`${shot.title} ${label}`} />
        ) : (
          <>
            <Wand2 size={21} />
            <strong>{frameType === "first" ? "Generate start frame" : "Generate end frame"}</strong>
            <small>Nano Banana Pro output, upload fallback allowed</small>
          </>
        )}
      </label>
      {frame && <p>{frame.name}</p>}
      {job?.message && <p className={`job-message ${job.status}`}>{job.message}</p>}
    </div>
  );
}

async function callGeminiImageGeneration({ apiKey, prompt, sceneImage, productViews, anchorFrame, anchorKind }) {
  const parts = [
    {
      text:
        `${prompt}\n\nGenerate one production-ready square 1:1 image. ` +
        `Use uploaded product references for identity and uploaded scene image for environment continuity. ` +
        `Anchor image role: ${anchorKind || "none"}. ` +
        `If the anchor is the previous-shot-end-frame, treat it as the story state this frame must continue from; preserve the product/use state and do not regress to an earlier state. ` +
        `If the anchor is the current-shot-start-frame, preserve its camera crop, object coordinates, tile alignment, shadows, prop positions, and product placement while advancing only this shot's intended action. ` +
        `Return the generated image as image data.`
    }
  ];

  if (sceneImage?.file) {
    parts.push(await fileToInlinePart(sceneImage.file));
  }

  for (const view of productViews) {
    if (view.file) {
      parts.push(await fileToInlinePart(view.file));
    }
  }

  if (anchorFrame?.url) {
    parts.push(await dataUrlToInlinePart(anchorFrame.url, "start-frame-continuity-anchor.png"));
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_IMAGE_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseModalities: ["IMAGE", "TEXT"]
        }
      })
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini request failed (${response.status}): ${errorText.slice(0, 180)}`);
  }

  const data = await response.json();
  const responseParts = data?.candidates?.[0]?.content?.parts || [];
  const imagePart = responseParts.find((part) => part.inlineData || part.inline_data);
  const inlineData = imagePart?.inlineData || imagePart?.inline_data;

  if (!inlineData?.data) {
    const text = responseParts.map((part) => part.text).filter(Boolean).join(" ");
    throw new Error(text || "Gemini did not return an image.");
  }

  const mimeType = inlineData.mimeType || inlineData.mime_type || "image/png";
  return {
    url: `data:${mimeType};base64,${inlineData.data}`,
    mimeType
  };
}

function fileToInlinePart(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const data = result.split(",")[1];
      resolve({
        inline_data: {
          mime_type: file.type || "image/png",
          data
        }
      });
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

async function dataUrlToInlinePart(url, name) {
  if (url.startsWith("data:")) {
    const [meta, data] = url.split(",");
    const mimeType = meta.match(/data:(.*);base64/)?.[1] || "image/png";
    return {
      inline_data: {
        mime_type: mimeType,
        data
      }
    };
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not read ${name}.`);
  }
  const blob = await response.blob();
  return fileToInlinePart(new File([blob], name, { type: blob.type || "image/png" }));
}

function buildSceneAnalysis({ productLabel, sceneImage, extraRequirement }) {
  const imageName = sceneImage?.name || "existing-scene-context-image";
  const notes = extraRequirement.trim() || "none";

  const json = {
    source_image: {
      file_name: imageName,
      role: "existing_scene_context",
      analysis_status: sceneImage ? "ready_for_vision_model_extraction" : "waiting_for_scene_image"
    },
    environment: {
      location_type: "",
      room_or_area: "",
      surface_material: "",
      background_depth: "",
      cleanliness_or_clutter_level: "",
      brand_or_store_context: ""
    },
    camera_and_composition: {
      orientation: "",
      shot_size: "",
      camera_height: "",
      camera_angle: "",
      lens_feel: "",
      product_position_in_frame: "",
      negative_space: ""
    },
    lighting: {
      light_source_direction: "",
      light_quality: "",
      color_temperature: "",
      shadow_direction: "",
      reflection_notes: ""
    },
    objects_and_props: [
      {
        object_name: "",
        position_relative_to_product: "",
        keep_remove_or_modify: "",
        reason: ""
      }
    ],
    product_placement: {
      contact_surface: "",
      occlusions: "",
      scale_cues: "",
      nearby_interaction_space: ""
    },
    continuity_constraints: [
      "Preserve environment geometry, camera perspective, light direction, shadows, and surface contact.",
      "Do not change product identity, material, color, proportions, labels, or visible construction.",
      "Only remove or add objects when a shot explicitly requires it."
    ],
    shot_opportunities: {
      intro: "",
      product_in_use: "",
      human_interaction: "",
      optional_beauty_hold: ""
    },
    director_notes: notes
  };

  const prompt = `Gemini vision task: Analyze the uploaded scene context image for a product video shoot featuring ${productLabel}. Convert the image into strict JSON only, using exactly this schema and concise visual observations. Do not invent unseen details. Mark uncertain fields as "uncertain". Identify surrounding objects and whether each should be kept, removed, or modified for continuity. Preserve scene continuity for Gemini first/last-frame generation and Veo 3.1 video generation. Director notes: ${notes}. Schema: ${JSON.stringify(json)}`;

  return { json, prompt };
}

function buildPlan({ productLabel, sceneJsonText, sceneAnalysisPrompt, views, extraRequirement, shots }) {
  const scene = sceneJsonText.trim() || "structured JSON extracted from the existing scene context image";
  const notes = extraRequirement.trim()
    ? ` Additional director constraints: ${extraRequirement.trim()}`
    : "";
  const referenceText = views.length
    ? `${views.length} uploaded reference image${views.length > 1 ? "s" : ""}`
    : "the uploaded product reference images";
  const immutableTraits = PRODUCT_HINTS.join(", ");

  return {
    productLock: `Use ${referenceText} as strict identity references for ${productLabel}. Preserve ${immutableTraits}. Do not redesign, relabel, resize, recolor, simplify, add logos, or alter product proportions.`,
    sceneContinuity: `Keep the video inside the uploaded scene image as described by the structured JSON. Match camera height, lens feel, surface, light direction, shadows, reflections, and background object placement unless a shot explicitly removes clutter to reveal ${productLabel}.${notes}`,
    shots: shots.map((shot, index) => {
      const previousShot = index > 0 ? shots[index - 1] : null;
      const continuityLock =
        "Set-director continuity lock: within this shot, use the same square crop, perspective, camera height, tile/grout alignment, background, shadows, lighting, and every unrelated prop's coordinates between start and end frames. Across different shots the camera angle may change if it improves the product story, but each shot pair must be internally continuous. Do not move, resize, rotate, replace, or restyle unrelated objects. Only the product and items closely interacting with it may change.";
      const frameDelta = `Required frame delta: START STATE = ${shot.startState} END STATE = ${shot.endState}`;
      const storyChain =
        index === 0
          ? "Story chain: this is the first shot, so create the opening state for the product story."
          : `Story chain: this shot's FIRST/START FRAME must continue from the previous shot's LAST/END FRAME, using that prior ending as the starting story state or direct inspiration. Previous shot ended as: ${previousShot.endState} Do not jump backward to an earlier empty/unused product state. If the previous shot ended with contents, accessories, components, hands, configuration, application, assembly, or a use-state on/with the product, the next shot must begin with that same narrative state unless the camera angle changes while preserving the same story moment.`;
      const professionalDirection = `Act as an elite product-commercial director, product photographer, cinematographer, category stylist, and set director. Make a thoughtful creative choice that best introduces or advances ${productLabel}; do not blindly repeat examples. Director brief: ${shot.directorBrief} Creative possibilities: ${shot.creativeOptions}`;
      const actionPlausibility =
        "Physical plausibility rule: all human interaction must be believable for the object's weight, size, flexibility, heat, fragility, balance, ergonomics, and category. Large, flexible, heavy, hot, delicate, or awkward items cannot be unrealistically placed or lifted with one unsupported hand. Use two hands, supports, handles, tools, applicators, trays, stands, cables, straps, mitts, or category-appropriate aids when needed. Hands must have realistic contact points, grip, shadows, and scale.";
      const stageRule = STORY_STAGE_RULES[shot.id] || "";
      const progressionRule =
        "Progression rule: the last/end frame must be a later story moment than the first/start frame. Never reverse the process by going from complete to incomplete, prepared to unprepared, assembled to disassembled, configured to reset, applied to unapplied, opened to closed, filled to empty, connected to disconnected, worn to unworn, or used to unused unless the director notes explicitly request reset/removal.";
      const base = `Reference product: ${productLabel}. Scene JSON context: ${scene}. Use all product reference views to preserve exact identity. ${stageRule} ${progressionRule} ${actionPlausibility} ${professionalDirection} ${storyChain} ${continuityLock} ${frameDelta} ${shot.frameRule}${notes}`;
      const firstFramePrompt = `${base} Gemini Nano Banana Pro (${GEMINI_IMAGE_MODEL}) must generate a square 1:1 IMAGE for the FIRST/START FRAME of "${shot.title}". This is not the final state of this shot. Make a professional director's decision for the start state using the brief and story chain, then show that start state clearly: ${shot.startState} ${index > 0 ? "Use the previous shot's end frame as the narrative anchor. Continue the exact product/use state from that image; do not remove product contents, do not reset the product to empty, and do not undo a prior action." : ""} Match the existing environment and lighting. Preserve all unrelated surrounding scene objects in their original positions. Do not already show this shot's end-state change in the start frame.`;
      const lastFramePrompt = `${base} Gemini Nano Banana Pro (${GEMINI_IMAGE_MODEL}) must generate a square 1:1 IMAGE for the LAST/END FRAME of "${shot.title}" using the start-frame image as the continuity anchor. This image must be visibly different from the start frame because of a meaningful product-focused action, not because the set was rearranged. Make a professional director's decision for the end state using the brief, then show that end state clearly: ${shot.endState} Keep crop, tile alignment, unrelated props, shadows, and lighting consistent with the first-frame image. Product identity must remain unchanged. Do not introduce unrelated contents, accessories, hands, props, category items, or repositioned objects unless they are closely related to the product action.`;
      const videoPrompt = `Veo 3.1: Create a square 1:1 ${shot.duration}-second product video that transitions from the supplied FIRST FRAME IMAGE to the supplied LAST FRAME IMAGE. Treat both images as hard visual anchors: begin exactly on the first image and end exactly on the last image. The visible change must follow this frame delta: ${frameDelta} Existing unrelated objects must stay fixed in place; only animate the intended product or product-adjacent action. Subject is ${productLabel}; preserve exact product identity throughout. Shot purpose: ${shot.intent} Camera direction: ${shot.movement} Environment: ${scene}. Keep continuity with references, realistic physics, stable scale, natural light, no morphing, no label changes, no invented product features.`;
      return {
        ...shot,
        index: index + 1,
        storyChain,
        firstFramePrompt,
        lastFramePrompt,
        videoPrompt,
        combinedPrompt: `${firstFramePrompt}\n\n${lastFramePrompt}\n\n${videoPrompt}`
      };
    }),
    qa: [
      "Product silhouette, labels, color, scale, and materials match every reference.",
      "Uploaded scene image is converted into structured JSON before shot generation.",
      "Start and end frames preserve the same crop, object positions, tile alignment, lighting, and shadows.",
      "Start and end frames have a meaningful product-focused delta, not duplicate compositions.",
      "Shot 2 starts from shot 1's ending; shot 3 starts from shot 2's ending.",
      "The sequence never regresses from a used/product-filled state back to an empty unused state unless explicitly directed.",
      "Scene remains the same unless a shot intentionally removes clutter around the product.",
      "Gemini Nano Banana Pro generates start-frame and end-frame images for every shot.",
      "Combined runtime stays within the 10-12 second cap.",
      "Human interaction respects product scale, hand placement, contact shadows, and visibility.",
      "Usage props are functional, not decorative distractions."
    ]
  };
}

createRoot(document.getElementById("root")).render(<App />);
