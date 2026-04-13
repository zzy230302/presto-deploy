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
        setStore({
          presentations: data.store?.presentations || [],
        });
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

