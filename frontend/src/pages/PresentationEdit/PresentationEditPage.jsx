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
    return { useDefault: Boolean(bg.useDefault), mode: "image", src: bg.src || "" };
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
