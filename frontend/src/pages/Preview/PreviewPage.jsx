import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getStore } from "../../api/presentations";
import { useError } from "../../context/ErrorContext";
import SlideRenderer from "../../components/SlideRenderer/SlideRenderer";
import styles from "./PreviewPage.module.css";

function PreviewPage() {
  const navigate = useNavigate();
  const { showError } = useError();
  const { presentationId, slideNumber } = useParams();

  const presentationIdNumber = Number(presentationId);
  const currentSlideNumber = Math.max(1, Number(slideNumber) || 1);

  const [loading, setLoading] = useState(true);
  const [store, setStore] = useState({ presentations: [] });

  const presentation = useMemo(() => {
    return (store.presentations || []).find(
      (p) => Number(p.id) === presentationIdNumber,
    );
  }, [presentationIdNumber, store.presentations]);

  const slides = presentation?.slides || [];
  const totalSlides = slides.length;
  const currentSlideIndex = Math.min(
    Math.max(currentSlideNumber - 1, 0),
    Math.max(totalSlides - 1, 0),
  );
  const currentSlide = slides[currentSlideIndex];

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const data = await getStore();
        setStore({ presentations: data.store?.presentations || [] });
      } catch (error) {
        showError(error.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [showError]);

  useEffect(() => {
    if (loading) return;
    if (!presentation) {
      showError("Presentation not found.");
      navigate("/dashboard", { replace: true });
      return;
    }
    if (totalSlides === 0) {
      showError("Presentation has no slides.");
      navigate("/dashboard", { replace: true });
      return;
    }
    if (currentSlideNumber > totalSlides) {
      navigate(`/preview/presentation/${presentationIdNumber}/slide/${totalSlides}`, {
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
      if (event.key === "ArrowLeft" && currentSlideNumber > 1) {
        navigate(
          `/preview/presentation/${presentationIdNumber}/slide/${currentSlideNumber - 1}`,
        );
      }
      if (event.key === "ArrowRight" && currentSlideNumber < totalSlides) {
        navigate(
          `/preview/presentation/${presentationIdNumber}/slide/${currentSlideNumber + 1}`,
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentSlideNumber, navigate, presentationIdNumber, totalSlides]);

  return (
    <div className={styles.page}>
      {loading ? (
        <div className={styles.status}>Loading…</div>
      ) : (
        <>
          <div className={styles.stage}>
            <button
              type="button"
              className={`${styles.arrow} ${currentSlideNumber <= 1 ? styles.arrowDisabled : ""}`}
              disabled={currentSlideNumber <= 1}
              onClick={() =>
                navigate(
                  `/preview/presentation/${presentationIdNumber}/slide/${currentSlideNumber - 1}`,
                )
              }
              aria-label="Previous slide"
            >
              ←
            </button>

            <div className={styles.deck}>
              <SlideRenderer
                presentation={presentation}
                slide={currentSlide}
                showBorders={false}
                enableVideoInteraction
              />
              <div className={styles.slideNumber}>Slide {currentSlideNumber}</div>
            </div>

            <button
              type="button"
              className={`${styles.arrow} ${styles.arrowRight} ${currentSlideNumber >= totalSlides ? styles.arrowDisabled : ""}`}
              disabled={currentSlideNumber >= totalSlides}
              onClick={() =>
                navigate(
                  `/preview/presentation/${presentationIdNumber}/slide/${currentSlideNumber + 1}`,
                )
              }
              aria-label="Next slide"
            >
              →
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default PreviewPage;

