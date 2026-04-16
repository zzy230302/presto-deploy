import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Prism from "prismjs";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-python";
import "prismjs/components/prism-c";
import ConfirmModal from "../../components/ConfirmModal/ConfirmModal";
import { getStore, updateStore } from "../../api/presentations";
import { useError } from "../../context/ErrorContext";
import { detectCodeLanguage } from "../../utils/detectCodeLanguage";
import styles from "./PresentationEditPage.module.css";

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

function normalizeYouTubeEmbedUrl(inputUrl) {
  const raw = String(inputUrl || "").trim();
  if (!raw) {
    return "";
  }

  try {
    const url = new URL(raw);

    if (url.hostname === "youtu.be") {
      const videoId = url.pathname.replace("/", "");
      return videoId ? `https://www.youtube.com/embed/${videoId}` : raw;
    }

    if (url.hostname.endsWith("youtube.com")) {
      if (url.pathname === "/watch") {
        const videoId = url.searchParams.get("v");
        return videoId ? `https://www.youtube.com/embed/${videoId}` : raw;
      }

      if (url.pathname.startsWith("/embed/")) {
        return raw;
      }
    }

    return raw;
  } catch {
    return raw;
  }
}

function getElementLayer(el, index) {
  const layer = Number(el?.layer);
  if (!Number.isNaN(layer) && layer > 0) {
    return layer;
  }
  return index + 1;
}

function clampLayer(value, min, max) {
  const num = Math.trunc(Number(value));
  if (Number.isNaN(num)) {
    return min;
  }
  return Math.min(max, Math.max(min, num));
}

function normalizeBackground(bg) {
  if (!bg) {
    return { useDefault: true, mode: "solid", value: "#ffffff" };
  }

  // Backwards-compat with earlier structure: { type: "solid", value: ... }
  if (bg.type && !bg.mode) {
    // Treat legacy "plain white" as "use default background"
    if ((bg.value || "#ffffff").toLowerCase() === "#ffffff") {
      return { useDefault: true, mode: "solid", value: "#ffffff" };
    }
    return { useDefault: false, mode: "solid", value: bg.value || "#ffffff" };
  }

  if (bg.mode === "solid") {
    return {
      useDefault: Boolean(bg.useDefault),
      mode: "solid",
      value: bg.value || "#ffffff",
    };
  }
  if (bg.mode === "gradient") {
    return {
      useDefault: Boolean(bg.useDefault),
      mode: "gradient",
      from: bg.from || "#ffffff",
      to: bg.to || "#000000",
      direction: bg.direction || "to bottom",
    };
  }
  if (bg.mode === "image") {
    return {
      useDefault: Boolean(bg.useDefault),
      mode: "image",
      src: bg.src || "",
    };
  }

  return { useDefault: true, mode: "solid", value: "#ffffff" };
}

function getSlideBackgroundStyle(presentation, slide) {
  const defaultBg = normalizeBackground(presentation?.defaultBackground);
  const slideBg = normalizeBackground(slide?.background);
  const bg = slideBg.useDefault ? defaultBg : slideBg;

  if (bg.mode === "gradient") {
    return {
      backgroundImage: `linear-gradient(${bg.direction}, ${bg.from}, ${bg.to})`,
    };
  }

  if (bg.mode === "image") {
    return {
      backgroundImage: bg.src ? `url("${bg.src}")` : "none",
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
      backgroundColor: "#ffffff",
    };
  }

  return { backgroundColor: bg.value || "#ffffff" };
}

function PresentationEditPage() {
  const navigate = useNavigate();
  const { showError } = useError();
  const { presentationId, slideNumber } = useParams();

  const presentationIdNumber = Number(presentationId);
  const currentSlideNumber = Math.max(1, Number(slideNumber) || 1);

  const [loading, setLoading] = useState(true);
  const [store, setStore] = useState({ presentations: [] });

  const [showDeletePresentationConfirm, setShowDeletePresentationConfirm] =
    useState(false);

  const [showEditMetaModal, setShowEditMetaModal] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftThumbnail, setDraftThumbnail] = useState("");

  const [showBackgroundModal, setShowBackgroundModal] = useState(false);
  const [bgScope, setBgScope] = useState("slide"); // slide | default
  const [bgMode, setBgMode] = useState("solid"); // solid | gradient | image | default
  const [bgSolid, setBgSolid] = useState("#ffffff");
  const [bgFrom, setBgFrom] = useState("#ffffff");
  const [bgTo, setBgTo] = useState("#000000");
  const [bgDirection, setBgDirection] = useState("to bottom");
  const [bgImageSrc, setBgImageSrc] = useState("");

  const [showSlidePanel, setShowSlidePanel] = useState(false);

  const [showElementModal, setShowElementModal] = useState(false);
  const [elementMode, setElementMode] = useState("add"); // add | edit
  const [elementType, setElementType] = useState("text"); // text | image | video | code
  const [editingElementId, setEditingElementId] = useState(null);

  const [elementX, setElementX] = useState(0);
  const [elementY, setElementY] = useState(0);
  const [elementWidth, setElementWidth] = useState(30);
  const [elementHeight, setElementHeight] = useState(20);
  const [elementLayer, setElementLayer] = useState(1);

  const [textContent, setTextContent] = useState("");
  const [textFontSize, setTextFontSize] = useState(1);
  const [textColor, setTextColor] = useState("#111111");
  const [textFontFamily, setTextFontFamily] = useState("sans");

  const [imageSrc, setImageSrc] = useState("");
  const [imageAlt, setImageAlt] = useState("");

  const [videoUrl, setVideoUrl] = useState("");
  const [videoAutoplay, setVideoAutoplay] = useState(false);

  const [codeContent, setCodeContent] = useState("");
  const [codeFontSize, setCodeFontSize] = useState(1);

  /** When set, iframe receives pointer events so user can click YouTube controls */
  const [videoUnlockId, setVideoUnlockId] = useState(null);
  const videoSingleClickTimerRef = useRef(null);

  const presentation = useMemo(() => {
    return (store.presentations || []).find(
      (p) => Number(p.id) === presentationIdNumber,
    );
  }, [presentationIdNumber, store.presentations]);

  const slides = presentation?.slides || [];
  const totalSlides = slides.length;
  const isFirstSlide = currentSlideNumber <= 1;
  const isLastSlide = totalSlides > 0 && currentSlideNumber >= totalSlides;
  const currentSlideIndex = Math.min(
    Math.max(currentSlideNumber - 1, 0),
    Math.max(totalSlides - 1, 0),
  );

  const currentSlide = slides[currentSlideIndex];
  const currentElements = currentSlide?.elements || [];

  const layerMax = useMemo(() => {
    const n = currentElements.length;
    if (elementMode === "add") {
      return Math.max(1, n + 1);
    }
    return Math.max(1, n);
  }, [elementMode, currentElements.length]);

  useEffect(() => {
    setVideoUnlockId(null);
  }, [currentSlideIndex]);

  useEffect(() => {
    if (videoUnlockId == null) {
      return;
    }
    const timer = setTimeout(() => setVideoUnlockId(null), 30000);
    return () => clearTimeout(timer);
  }, [videoUnlockId]);

  useEffect(() => {
    return () => {
      if (videoSingleClickTimerRef.current) {
        clearTimeout(videoSingleClickTimerRef.current);
      }
    };
  }, []);

  const handleVideoOverlayClick = (el) => {
    if (videoSingleClickTimerRef.current) {
      clearTimeout(videoSingleClickTimerRef.current);
    }
    videoSingleClickTimerRef.current = setTimeout(() => {
      videoSingleClickTimerRef.current = null;
      setVideoUnlockId(el.id);
    }, 280);
  };

  const handleVideoOverlayDoubleClick = (el, event) => {
    event.preventDefault();
    event.stopPropagation();
    if (videoSingleClickTimerRef.current) {
      clearTimeout(videoSingleClickTimerRef.current);
      videoSingleClickTimerRef.current = null;
    }
    openEditElementModal(el);
  };

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const data = await getStore();
        const presentations = (data.store?.presentations || []).map((p) => {
          const defaultBackground = p.defaultBackground
            ? normalizeBackground(p.defaultBackground)
            : undefined;
          const slides = (p.slides || []).map((s) => {
            const bg = normalizeBackground(s.background);
            return {
              ...s,
              background: bg,
            };
          });
          return { ...p, defaultBackground, slides };
        });

        setStore({ presentations });
      } catch (error) {
        showError(error.message);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [showError]);

  useEffect(() => {
    if (loading) {
      return;
    }

    if (!presentation) {
      showError("Presentation not found.");
      navigate("/dashboard", { replace: true });
      return;
    }

    if (totalSlides === 0) {
      showError("Presentation has no slides. Please delete and recreate.");
      navigate("/dashboard", { replace: true });
      return;
    }

    if (currentSlideNumber > totalSlides) {
      navigate(`/presentation/${presentationIdNumber}/slide/${totalSlides}`, {
        replace: true,
      });
    }
  }, [
    currentSlideNumber,
    loading,
    navigate,
    presentation,
    presentationIdNumber,
    showError,
    totalSlides,
  ]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "ArrowLeft") {
        if (!isFirstSlide) {
          navigate(
            `/presentation/${presentationIdNumber}/slide/${currentSlideNumber - 1}`,
          );
        }
      }

      if (event.key === "ArrowRight") {
        if (!isLastSlide) {
          navigate(
            `/presentation/${presentationIdNumber}/slide/${currentSlideNumber + 1}`,
          );
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    currentSlideNumber,
    isFirstSlide,
    isLastSlide,
    navigate,
    presentationIdNumber,
  ]);

  const persistStore = async (nextStore) => {
    try {
      await updateStore(nextStore);
      setStore(nextStore);
      return true;
    } catch (error) {
      showError(error.message);
      return false;
    }
  };

  const handleBack = () => {
    navigate("/dashboard");
  };

  const handleOpenEditMeta = () => {
    if (!presentation) {
      return;
    }
    setDraftTitle(presentation.name || "");
    setDraftThumbnail(presentation.thumbnail || "");
    setShowEditMetaModal(true);
  };

  const handleSaveMeta = async (event) => {
    event.preventDefault();
    if (!presentation) {
      return;
    }

    const nextPresentations = (store.presentations || []).map((p) => {
      if (Number(p.id) !== presentationIdNumber) {
        return p;
      }

      return {
        ...p,
        name: draftTitle.trim() || p.name || "Untitled",
        thumbnail: draftThumbnail || "",
      };
    });

    const ok = await persistStore({ presentations: nextPresentations });
    if (ok) {
      setShowEditMetaModal(false);
    }
  };

  const handleDeletePresentation = async () => {
    const nextPresentations = (store.presentations || []).filter(
      (p) => Number(p.id) !== presentationIdNumber,
    );

    const ok = await persistStore({ presentations: nextPresentations });
    if (ok) {
      navigate("/dashboard", { replace: true });
    }
  };

  const handleCreateSlide = async () => {
    if (!presentation) {
      return;
    }

    const nextSlideId = Date.now();
    const newSlide = {
      id: nextSlideId,
      background: { type: "solid", value: "#ffffff" },
      elements: [],
    };

    const nextPresentations = (store.presentations || []).map((p) => {
      if (Number(p.id) !== presentationIdNumber) {
        return p;
      }
      return {
        ...p,
        slides: [...(p.slides || []), newSlide],
      };
    });

    const ok = await persistStore({ presentations: nextPresentations });
    if (ok) {
      navigate(
        `/presentation/${presentationIdNumber}/slide/${totalSlides + 1}`,
      );
    }
  };

  const handleDeleteSlide = async () => {
    if (!presentation) {
      return;
    }

    if (totalSlides <= 1) {
      showError(
        "Cannot delete the only slide. Please delete the presentation.",
      );
      return;
    }

    const nextPresentations = (store.presentations || []).map((p) => {
      if (Number(p.id) !== presentationIdNumber) {
        return p;
      }
      const nextSlides = (p.slides || []).filter(
        (_, index) => index !== currentSlideIndex,
      );
      return {
        ...p,
        slides: nextSlides,
      };
    });

    const ok = await persistStore({ presentations: nextPresentations });
    if (ok) {
      const nextSlideNumber = Math.max(1, currentSlideNumber - 1);
      navigate(
        `/presentation/${presentationIdNumber}/slide/${nextSlideNumber}`,
        { replace: true },
      );
    }
  };

  const openBackgroundEditor = (scope) => {
    if (!presentation) {
      return;
    }

    const bg =
      scope === "default"
        ? normalizeBackground(presentation.defaultBackground)
        : normalizeBackground(currentSlide?.background);

    setBgScope(scope);
    setBgMode(bg.mode);
    setBgSolid(bg.value || "#ffffff");
    setBgFrom(bg.from || "#ffffff");
    setBgTo(bg.to || "#000000");
    setBgDirection(bg.direction || "to bottom");
    setBgImageSrc(bg.src || "");
    setShowBackgroundModal(true);
  };

  const saveBackground = async (event) => {
    event.preventDefault();
    if (!presentation) {
      return;
    }

    let nextBg;
    if (bgMode === "default") {
      nextBg = { useDefault: true, mode: "solid", value: "#ffffff" };
    } else if (bgMode === "gradient") {
      nextBg = {
        useDefault: false,
        mode: "gradient",
        from: bgFrom,
        to: bgTo,
        direction: bgDirection,
      };
    } else if (bgMode === "image") {
      nextBg = { useDefault: false, mode: "image", src: bgImageSrc };
    } else {
      nextBg = { useDefault: false, mode: "solid", value: bgSolid };
    }

    const nextPresentations = (store.presentations || []).map((p) => {
      if (Number(p.id) !== presentationIdNumber) {
        return p;
      }

      if (bgScope === "default") {
        return { ...p, defaultBackground: nextBg };
      }

      const nextSlides = (p.slides || []).map((s, idx) => {
        if (idx !== currentSlideIndex) {
          return s;
        }
        return { ...s, background: nextBg };
      });

      return { ...p, slides: nextSlides };
    });

    const ok = await persistStore({ presentations: nextPresentations });
    if (ok) {
      setShowBackgroundModal(false);
    }
  };

  const openPreview = () => {
    const url = `/preview/presentation/${presentationIdNumber}/slide/${currentSlideNumber}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const resetElementDraft = () => {
    setEditingElementId(null);
    setElementX(0);
    setElementY(0);
    setElementWidth(30);
    setElementHeight(20);
    setElementLayer(1);

    setTextContent("");
    setTextFontSize(1);
    setTextColor("#111111");
    setTextFontFamily("sans");

    setImageSrc("");
    setImageAlt("");

    setVideoUrl("");
    setVideoAutoplay(false);

    setCodeContent("");
    setCodeFontSize(1);
  };

  const openAddElementModal = (type) => {
    resetElementDraft();
    setElementMode("add");
    setElementType(type);
    setElementLayer((currentElements?.length || 0) + 1);
    setShowElementModal(true);
  };

  const openEditElementModal = (element) => {
    resetElementDraft();
    setElementMode("edit");
    setElementType(element.type);
    setEditingElementId(element.id);
    setElementX(element.x ?? 0);
    setElementY(element.y ?? 0);
    setElementWidth(element.width ?? 30);
    setElementHeight(element.height ?? 20);
    const idx = (currentElements || []).findIndex((e) => e.id === element.id);
    setElementLayer(getElementLayer(element, Math.max(idx, 0)));

    if (element.type === "text") {
      setTextContent(element.text ?? "");
      setTextFontSize(element.fontSize ?? 1);
      setTextColor(element.color ?? "#111111");
      setTextFontFamily(element.fontFamily ?? "sans");
    }

    if (element.type === "image") {
      setImageSrc(element.src ?? "");
      setImageAlt(element.alt ?? "");
    }

    if (element.type === "video") {
      setVideoUrl(element.url ?? "");
      setVideoAutoplay(Boolean(element.autoplay));
    }

    if (element.type === "code") {
      setCodeContent(element.code ?? "");
      setCodeFontSize(element.fontSize ?? 1);
    }

    setShowElementModal(true);
  };

  const upsertElement = async (nextElement) => {
    if (!presentation || !currentSlide) {
      return;
    }

    const nextPresentations = (store.presentations || []).map((p) => {
      if (Number(p.id) !== presentationIdNumber) {
        return p;
      }

      const nextSlides = (p.slides || []).map((slide, index) => {
        if (index !== currentSlideIndex) {
          return slide;
        }

        const existing = slide.elements || [];
        const ordered = existing
          .slice()
          .map((e, idx) => ({ ...e, layer: getElementLayer(e, idx) }))
          .sort((a, b) => (Number(a.layer) || 0) - (Number(b.layer) || 0));

        const existingIndex = ordered.findIndex((e) => e.id === nextElement.id);
        const without = ordered.filter((e) => e.id !== nextElement.id);

        // If adding, default to top (end). If editing, respect requested layer.
        const targetIndex =
          existingIndex >= 0
            ? clampLayer(nextElement.layer, 1, without.length + 1) - 1
            : without.length;

        const inserted = without.toSpliced(targetIndex, 0, nextElement);

        // Re-number layers to avoid collisions and keep deterministic ordering.
        const nextElements = inserted.map((e, idx) => ({
          ...e,
          layer: idx + 1,
        }));

        return {
          ...slide,
          elements: nextElements,
        };
      });

      return {
        ...p,
        slides: nextSlides,
      };
    });

    await persistStore({ presentations: nextPresentations });
  };

  const deleteElement = async (elementId) => {
    if (!presentation || !currentSlide) {
      return;
    }

    const nextPresentations = (store.presentations || []).map((p) => {
      if (Number(p.id) !== presentationIdNumber) {
        return p;
      }

      const nextSlides = (p.slides || []).map((slide, index) => {
        if (index !== currentSlideIndex) {
          return slide;
        }

        return {
          ...slide,
          elements: (slide.elements || []).filter((e) => e.id !== elementId),
        };
      });

      return {
        ...p,
        slides: nextSlides,
      };
    });

    await persistStore({ presentations: nextPresentations });
  };

  const handleSaveElement = async (event) => {
    event.preventDefault();
    if (!presentation || !currentSlide) {
      return;
    }

    const insertLayerMax = (currentElements || []).length + 1;
    const editLayerMax = Math.max(1, (currentElements || []).length);

    const base = {
      id: elementMode === "edit" ? editingElementId : Date.now(),
      type: elementType,
      x: clampPercent(elementX),
      y: clampPercent(elementY),
      width: clampPercent(elementWidth),
      height: clampPercent(elementHeight),
      layer:
        elementMode === "edit"
          ? clampLayer(elementLayer, 1, editLayerMax)
          : insertLayerMax,
    };

    let nextElement = base;

    if (elementType === "text") {
      nextElement = {
        ...base,
        text: textContent,
        fontSize: clampPositive(textFontSize, 1),
        color: textColor || "#111111",
        fontFamily: textFontFamily || "sans",
      };
    }

    if (elementType === "image") {
      if (!imageSrc.trim()) {
        showError("Image URL/base64 is required.");
        return;
      }
      nextElement = {
        ...base,
        src: imageSrc.trim(),
        alt: imageAlt || "image",
      };
    }

    if (elementType === "video") {
      const normalized = normalizeYouTubeEmbedUrl(videoUrl);
      if (!normalized) {
        showError("YouTube embed URL is required.");
        return;
      }
      nextElement = {
        ...base,
        url: normalized,
        autoplay: Boolean(videoAutoplay),
      };
    }

    if (elementType === "code") {
      nextElement = {
        ...base,
        code: codeContent,
        fontSize: clampPositive(codeFontSize, 1),
      };
    }

    await upsertElement(nextElement);
    setShowElementModal(false);
  };

  const renderHighlightedCode = (code) => {
    const language = detectCodeLanguage(code);
    const grammar =
      language === "python"
        ? Prism.languages.python
        : language === "c"
          ? Prism.languages.c
          : Prism.languages.javascript;

    const html = Prism.highlight(String(code || ""), grammar, language);
    return { __html: html };
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.back} onClick={handleBack}>
          ← Dashboard
        </button>

        <div className={styles.headerMain}>
          <div className={styles.titleBlock}>
            <h1 className={styles.title}>{presentation?.name || "Untitled"}</h1>
            <button
              type="button"
              className={styles.linkButton}
              onClick={handleOpenEditMeta}
            >
              Edit title / thumbnail
            </button>
          </div>

          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.dangerButton}
              onClick={() => setShowDeletePresentationConfirm(true)}
            >
              Delete Presentation
            </button>
          </div>
        </div>
      </header>

      {loading ? (
        <p className={styles.statusText}>Loading...</p>
      ) : !presentation ? (
        <p className={styles.statusText}>Presentation not found.</p>
      ) : (
        <div className={styles.deck}>
          <div className={styles.deckTopControls}>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={handleCreateSlide}
            >
              New Slide
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={handleDeleteSlide}
            >
              Delete Slide
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => setShowSlidePanel(true)}
            >
              Slides
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => openBackgroundEditor("slide")}
            >
              Background
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={openPreview}
            >
              Preview
            </button>
          </div>

          <div className={styles.tools}>
            <span className={styles.toolsLabel}>Add element:</span>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => openAddElementModal("text")}
            >
              Text
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => openAddElementModal("image")}
            >
              Image
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => openAddElementModal("video")}
            >
              Video
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => openAddElementModal("code")}
            >
              Code
            </button>
          </div>

          <div className={styles.slideStage}>
            {totalSlides > 1 && (
              <>
                <button
                  type="button"
                  className={`${styles.arrow} ${isFirstSlide ? styles.arrowDisabled : ""}`}
                  onClick={() =>
                    navigate(
                      `/presentation/${presentationIdNumber}/slide/${currentSlideNumber - 1}`,
                    )
                  }
                  disabled={isFirstSlide}
                  aria-label="Previous slide"
                >
                  ←
                </button>
                <button
                  type="button"
                  className={`${styles.arrow} ${styles.arrowRight} ${isLastSlide ? styles.arrowDisabled : ""}`}
                  onClick={() =>
                    navigate(
                      `/presentation/${presentationIdNumber}/slide/${currentSlideNumber + 1}`,
                    )
                  }
                  disabled={isLastSlide}
                  aria-label="Next slide"
                >
                  →
                </button>
              </>
            )}

            <div
              className={styles.slide}
              style={getSlideBackgroundStyle(presentation, currentSlide)}
            >
              <div className={styles.slideNumber}>
                Slide {currentSlideNumber}
              </div>

              {(currentElements || [])
                .slice()
                .sort((a, b) => {
                  const aIndex = (currentElements || []).findIndex(
                    (x) => x.id === a.id,
                  );
                  const bIndex = (currentElements || []).findIndex(
                    (x) => x.id === b.id,
                  );
                  return (
                    getElementLayer(a, aIndex) - getElementLayer(b, bIndex)
                  );
                })
                .map((el, index) => {
                  const layer = getElementLayer(el, index);
                  const style = {
                    left: `${clampPercent(el.x)}%`,
                    top: `${clampPercent(el.y)}%`,
                    width: `${clampPercent(el.width)}%`,
                    height: `${clampPercent(el.height)}%`,
                    zIndex: layer,
                  };

                  if (el.type === "text") {
                    return (
                      <div
                        key={el.id}
                        className={`${styles.elementBox} ${styles.textBox}`}
                        style={style}
                        onDoubleClick={() => openEditElementModal(el)}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          deleteElement(el.id);
                        }}
                      >
                        <div
                          className={styles.textElement}
                          style={{
                            fontSize: `${clampPositive(el.fontSize, 1)}em`,
                            color: el.color || "#111111",
                            fontFamily:
                              el.fontFamily === "serif"
                                ? "Georgia, 'Times New Roman', Times, serif"
                                : el.fontFamily === "mono"
                                  ? "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace"
                                  : "system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif",
                          }}
                        >
                          {el.text || ""}
                        </div>
                      </div>
                    );
                  }

                  if (el.type === "image") {
                    return (
                      <div
                        key={el.id}
                        className={styles.elementBox}
                        style={style}
                        onDoubleClick={() => openEditElementModal(el)}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          deleteElement(el.id);
                        }}
                      >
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
                    const unlocked = videoUnlockId === el.id;
                    return (
                      <div
                        key={el.id}
                        className={styles.elementBox}
                        style={style}
                        onContextMenuCapture={(event) => {
                          event.preventDefault();
                          deleteElement(el.id);
                        }}
                      >
                        <div className={styles.videoShell}>
                          <iframe
                            className={styles.videoElement}
                            src={src}
                            title="YouTube video"
                            style={{
                              pointerEvents: unlocked ? "auto" : "none",
                            }}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                          />
                          {!unlocked && (
                            <button
                              type="button"
                              className={styles.videoOverlay}
                              onClick={() => handleVideoOverlayClick(el)}
                              onDoubleClick={(event) =>
                                handleVideoOverlayDoubleClick(el, event)
                              }
                            >
                              <span className={styles.videoHint}>
                                Click to use player · Double-click to edit
                              </span>
                            </button>
                          )}
                          {unlocked && (
                            <button
                              type="button"
                              className={styles.videoLockButton}
                              onClick={(event) => {
                                event.stopPropagation();
                                setVideoUnlockId(null);
                              }}
                            >
                              Lock
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  }

                  if (el.type === "code") {
                    return (
                      <div
                        key={el.id}
                        className={styles.elementBox}
                        style={style}
                        onDoubleClick={() => openEditElementModal(el)}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          deleteElement(el.id);
                        }}
                      >
                        <pre
                          className={styles.codeElement}
                          style={{
                            fontSize: `${clampPositive(el.fontSize, 1)}em`,
                          }}
                        >
                          <code
                            dangerouslySetInnerHTML={renderHighlightedCode(
                              el.code,
                            )}
                          />
                        </pre>
                      </div>
                    );
                  }

                  return null;
                })}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={showDeletePresentationConfirm}
        title="Delete presentation"
        message="Are you sure?"
        confirmText="Yes"
        cancelText="No"
        danger
        onCancel={() => setShowDeletePresentationConfirm(false)}
        onConfirm={handleDeletePresentation}
      />

      {showEditMetaModal && (
        <div
          className={styles.modalOverlay}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setShowEditMetaModal(false);
            }
          }}
        >
          <div className={styles.modal} role="dialog" aria-modal="true">
            <div className={styles.modalHeader}>
              <h2>Edit presentation</h2>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setShowEditMetaModal(false)}
              >
                ×
              </button>
            </div>
            <form onSubmit={handleSaveMeta} className={styles.form}>
              <label className={styles.label}>
                Title
                <input
                  className={styles.input}
                  type="text"
                  value={draftTitle}
                  onChange={(event) => setDraftTitle(event.target.value)}
                />
              </label>

              <label className={styles.label}>
                Thumbnail (URL or base64)
                <input
                  className={styles.input}
                  type="text"
                  value={draftThumbnail}
                  onChange={(event) => setDraftThumbnail(event.target.value)}
                  placeholder="https://... or data:image/..."
                />
              </label>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => setShowEditMetaModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.primaryButton}>
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showElementModal && (
        <div
          className={styles.modalOverlay}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setShowElementModal(false);
            }
          }}
        >
          <div className={styles.modal} role="dialog" aria-modal="true">
            <div className={styles.modalHeader}>
              <h2>
                {elementMode === "edit" ? "Edit" : "Add"} {elementType}
              </h2>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setShowElementModal(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveElement} className={styles.form}>
              <div className={styles.grid2}>
                <label className={styles.label}>
                  Width (%)
                  <input
                    className={styles.input}
                    type="number"
                    min="0"
                    max="100"
                    value={elementWidth}
                    onChange={(event) => setElementWidth(event.target.value)}
                  />
                </label>

                <label className={styles.label}>
                  Height (%)
                  <input
                    className={styles.input}
                    type="number"
                    min="0"
                    max="100"
                    value={elementHeight}
                    onChange={(event) => setElementHeight(event.target.value)}
                  />
                </label>

                <label className={styles.label}>
                  X (%)
                  <input
                    className={styles.input}
                    type="number"
                    min="0"
                    max="100"
                    value={elementX}
                    onChange={(event) => setElementX(event.target.value)}
                  />
                </label>

                <label className={styles.label}>
                  Y (%)
                  <input
                    className={styles.input}
                    type="number"
                    min="0"
                    max="100"
                    value={elementY}
                    onChange={(event) => setElementY(event.target.value)}
                  />
                </label>

                <label className={styles.label}>
                  Layer
                  <input
                    className={styles.input}
                    type="number"
                    min="1"
                    max={layerMax}
                    value={elementLayer}
                    onChange={(event) => setElementLayer(event.target.value)}
                  />
                </label>
              </div>

              <div className={styles.layerButtons}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => setElementLayer(1)}
                  disabled={layerMax <= 1}
                >
                  To back
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() =>
                    setElementLayer((value) =>
                      Math.max(1, clampLayer(value, 1, layerMax) - 1),
                    )
                  }
                  disabled={layerMax <= 1}
                >
                  Back
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() =>
                    setElementLayer((value) =>
                      Math.min(layerMax, clampLayer(value, 1, layerMax) + 1),
                    )
                  }
                  disabled={layerMax <= 1}
                >
                  Front
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => setElementLayer(layerMax)}
                  disabled={layerMax <= 1}
                >
                  To front
                </button>
              </div>

              {elementType === "text" && (
                <>
                  <label className={styles.label}>
                    Text
                    <textarea
                      className={styles.textarea}
                      value={textContent}
                      onChange={(event) => setTextContent(event.target.value)}
                      rows={4}
                    />
                  </label>

                  <div className={styles.grid2}>
                    <label className={styles.label}>
                      Font size (em)
                      <input
                        className={styles.input}
                        type="number"
                        step="0.1"
                        value={textFontSize}
                        onChange={(event) =>
                          setTextFontSize(event.target.value)
                        }
                      />
                    </label>
                    <label className={styles.label}>
                      Color (HEX)
                      <input
                        className={styles.input}
                        type="text"
                        value={textColor}
                        onChange={(event) => setTextColor(event.target.value)}
                        placeholder="#112233"
                      />
                    </label>
                    <label className={styles.label}>
                      Font
                      <select
                        className={styles.select}
                        value={textFontFamily}
                        onChange={(event) =>
                          setTextFontFamily(event.target.value)
                        }
                      >
                        <option value="sans">Sans</option>
                        <option value="serif">Serif</option>
                        <option value="mono">Mono</option>
                      </select>
                    </label>
                  </div>
                </>
              )}

              {elementType === "image" && (
                <>
                  <label className={styles.label}>
                    URL or base64
                    <input
                      className={styles.input}
                      type="text"
                      value={imageSrc}
                      onChange={(event) => setImageSrc(event.target.value)}
                      placeholder="https://... or data:image/..."
                    />
                  </label>
                  <label className={styles.label}>
                    Alt
                    <input
                      className={styles.input}
                      type="text"
                      value={imageAlt}
                      onChange={(event) => setImageAlt(event.target.value)}
                      placeholder="Describe the image"
                    />
                  </label>
                </>
              )}

              {elementType === "video" && (
                <>
                  <label className={styles.label}>
                    YouTube embed URL
                    <input
                      className={styles.input}
                      type="text"
                      value={videoUrl}
                      onChange={(event) => setVideoUrl(event.target.value)}
                      placeholder="https://www.youtube.com/embed/..."
                    />
                  </label>
                  <label className={styles.checkboxRow}>
                    <input
                      type="checkbox"
                      checked={videoAutoplay}
                      onChange={(event) =>
                        setVideoAutoplay(event.target.checked)
                      }
                    />
                    Autoplay
                  </label>
                </>
              )}

              {elementType === "code" && (
                <>
                  <label className={styles.label}>
                    Code
                    <textarea
                      className={styles.textarea}
                      value={codeContent}
                      onChange={(event) => setCodeContent(event.target.value)}
                      rows={6}
                    />
                  </label>

                  <label className={styles.label}>
                    Font size (em)
                    <input
                      className={styles.input}
                      type="number"
                      step="0.1"
                      value={codeFontSize}
                      onChange={(event) => setCodeFontSize(event.target.value)}
                    />
                  </label>
                  <p className={styles.helpText}>
                    Language auto-detected (JavaScript / Python / C).
                  </p>
                </>
              )}

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => setShowElementModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.primaryButton}>
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBackgroundModal && (
        <div
          className={styles.modalOverlay}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setShowBackgroundModal(false);
            }
          }}
        >
          <div className={styles.modal} role="dialog" aria-modal="true">
            <div className={styles.modalHeader}>
              <h2>Background</h2>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setShowBackgroundModal(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={saveBackground} className={styles.form}>
              <div className={styles.grid2}>
                <label className={styles.label}>
                  Scope
                  <select
                    className={styles.select}
                    value={bgScope}
                    onChange={(event) => setBgScope(event.target.value)}
                  >
                    <option value="slide">Current slide</option>
                    <option value="default">Default (all slides)</option>
                  </select>
                </label>

                <label className={styles.label}>
                  Type
                  <select
                    className={styles.select}
                    value={bgMode}
                    onChange={(event) => setBgMode(event.target.value)}
                  >
                    {bgScope === "slide" && (
                      <option value="default">Default</option>
                    )}
                    <option value="solid">Solid</option>
                    <option value="gradient">Gradient</option>
                    <option value="image">Image</option>
                  </select>
                </label>
              </div>

              {bgScope === "slide" && (
                <label className={styles.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={bgMode === "default"}
                    onChange={(event) => {
                      if (event.target.checked) {
                        setBgMode("default");
                      } else {
                        setBgMode("solid");
                      }
                    }}
                  />
                  Use default background for this slide
                </label>
              )}

              {bgMode === "solid" && (
                <label className={styles.label}>
                  Color
                  <input
                    className={styles.input}
                    type="text"
                    value={bgSolid}
                    onChange={(event) => setBgSolid(event.target.value)}
                    placeholder="#ffffff"
                  />
                </label>
              )}

              {bgMode === "gradient" && (
                <>
                  <div className={styles.grid2}>
                    <label className={styles.label}>
                      From
                      <input
                        className={styles.input}
                        type="text"
                        value={bgFrom}
                        onChange={(event) => setBgFrom(event.target.value)}
                        placeholder="#ffffff"
                      />
                    </label>
                    <label className={styles.label}>
                      To
                      <input
                        className={styles.input}
                        type="text"
                        value={bgTo}
                        onChange={(event) => setBgTo(event.target.value)}
                        placeholder="#000000"
                      />
                    </label>
                  </div>
                  <label className={styles.label}>
                    Direction
                    <select
                      className={styles.select}
                      value={bgDirection}
                      onChange={(event) => setBgDirection(event.target.value)}
                    >
                      <option value="to bottom">Top → Bottom</option>
                      <option value="to right">Left → Right</option>
                      <option value="to bottom right">
                        TopLeft → BottomRight
                      </option>
                      <option value="to bottom left">
                        TopRight → BottomLeft
                      </option>
                    </select>
                  </label>
                </>
              )}

              {bgMode === "image" && (
                <label className={styles.label}>
                  Image URL / base64
                  <input
                    className={styles.input}
                    type="text"
                    value={bgImageSrc}
                    onChange={(event) => setBgImageSrc(event.target.value)}
                    placeholder="https://... or data:image/..."
                  />
                </label>
              )}

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => setShowBackgroundModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.primaryButton}>
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSlidePanel && (
        <div
          className={styles.panelOverlay}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setShowSlidePanel(false);
            }
          }}
        >
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>Slides</h2>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setShowSlidePanel(false)}
              >
                ×
              </button>
            </div>
            <div className={styles.panelGrid}>
              {(slides || []).map((_, idx) => {
                const n = idx + 1;
                const active = n === currentSlideNumber;
                return (
                  <button
                    key={n}
                    type="button"
                    className={`${styles.slideChip} ${active ? styles.slideChipActive : ""}`}
                    onClick={() => {
                      setShowSlidePanel(false);
                      navigate(
                        `/presentation/${presentationIdNumber}/slide/${n}`,
                      );
                    }}
                  >
                    Slide {n}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PresentationEditPage;
