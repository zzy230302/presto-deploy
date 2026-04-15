import Prism from "prismjs";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-python";
import "prismjs/components/prism-c";
import { detectCodeLanguage } from "../../utils/detectCodeLanguage";
import styles from "./SlideRenderer.module.css";

function clampPercent(value) {
  const num = Number(value);
  if (Number.isNaN(num)) {
    return 0;
  }
  return Math.min(100, Math.max(0, num));
}

function clampPositive(value, fallback = 1) {
  const num = Number(value);
  if (Number.isNaN(num) || num <= 0) {
    return fallback;
  }
  return num;
}

function getElementLayer(el, index) {
  const layer = Number(el?.layer);
  if (!Number.isNaN(layer) && layer > 0) {
    return layer;
  }
  return index + 1;
}

function renderHighlightedCode(code) {
  const language = detectCodeLanguage(code);
  const grammar =
    language === "python"
      ? Prism.languages.python
      : language === "c"
        ? Prism.languages.c
        : Prism.languages.javascript;

  const html = Prism.highlight(String(code || ""), grammar, language);
  return { __html: html };
}

function getSlideBackgroundCss(presentation, slide) {
  const fallbackDefault = { useDefault: true, mode: "solid", value: "#ffffff" };
  const defaultBg = presentation?.defaultBackground || fallbackDefault;
  const slideBg = slide?.background || fallbackDefault;
  const bg = slideBg.useDefault ? defaultBg : slideBg;
  const mode = bg?.mode || "solid";

  if (mode === "gradient") {
    const from = bg?.from || "#ffffff";
    const to = bg?.to || "#000000";
    const direction = bg?.direction || "to bottom";
    return { backgroundImage: `linear-gradient(${direction}, ${from}, ${to})` };
  }

  if (mode === "image") {
    const src = bg?.src || "";
    return {
      backgroundImage: src ? `url("${src}")` : "none",
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
      backgroundColor: "#ffffff",
    };
  }

  return { backgroundColor: bg?.value || "#ffffff" };
}

export default function SlideRenderer({
  presentation,
  slide,
  showBorders = true,
  enableVideoInteraction = true,
}) {
  const elements = slide?.elements || [];

  return (
    <div
      className={styles.slide}
      style={getSlideBackgroundCss(presentation, slide)}
    >
      {elements
        .slice()
        .sort((a, b) => getElementLayer(a, 0) - getElementLayer(b, 0))
        .map((el, index) => {
          const layer = getElementLayer(el, index);
          const style = {
            left: `${clampPercent(el.x)}%`,
            top: `${clampPercent(el.y)}%`,
            width: `${clampPercent(el.width)}%`,
            height: `${clampPercent(el.height)}%`,
            zIndex: layer,
          };

          const boxClassName = showBorders ? styles.elementBox : styles.elementBoxNoBorder;

          if (el.type === "text") {
            return (
              <div key={el.id} className={boxClassName} style={style}>
                <div
                  className={styles.textElement}
                  style={{
                    fontSize: `${clampPositive(el.fontSize, 1)}em`,
                    color: el.color || "#111111",
                    fontFamily: el.fontFamily || "system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif",
                  }}
                >
                  {el.text || ""}
                </div>
              </div>
            );
          }

          if (el.type === "image") {
            return (
              <div key={el.id} className={boxClassName} style={style}>
                <img
                  className={styles.imageElement}
                  src={el.src}
                  alt={el.alt || "image"}
                />
              </div>
            );
          }

          if (el.type === "video") {
            const src = el.autoplay
              ? `${el.url}${String(el.url).includes("?") ? "&" : "?"}autoplay=1&mute=1`
              : el.url;
            return (
              <div key={el.id} className={boxClassName} style={style}>
                <div className={styles.videoShell}>
                  <iframe
                    className={styles.videoElement}
                    src={src}
                    title="YouTube video"
                    style={{ pointerEvents: enableVideoInteraction ? "auto" : "none" }}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
              </div>
            );
          }

          if (el.type === "code") {
            return (
              <div key={el.id} className={boxClassName} style={style}>
                <pre
                  className={styles.codeElement}
                  style={{ fontSize: `${clampPositive(el.fontSize, 1)}em` }}
                >
                  <code dangerouslySetInnerHTML={renderHighlightedCode(el.code)} />
                </pre>
              </div>
            );
          }

          return null;
        })}
    </div>
  );
}

