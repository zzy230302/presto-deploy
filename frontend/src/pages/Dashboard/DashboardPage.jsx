import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getStore, updateStore } from "../../api/presentations";
import { useAuth } from "../../context/AuthContext";
import { useError } from "../../context/ErrorContext";
import styles from "./DashboardPage.module.css";

function DashboardPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { showError } = useError();

  const [store, setStore] = useState({ presentations: [] });
  const [loading, setLoading] = useState(true);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [thumbnail, setThumbnail] = useState("");

  useEffect(() => {
    loadPresentations();
  }, []);

  const loadPresentations = async () => {
    try {
      setLoading(true);
      const data = await getStore();

      const safeStore = {
        presentations: data.store?.presentations || [],
      };

      setStore(safeStore);
    } catch (error) {
      showError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const resetCreateForm = () => {
    setName("");
    setDescription("");
    setThumbnail("");
  };

  const openCreateModal = () => {
    resetCreateForm();
    setShowCreateModal(true);
  };

  const closeCreateModal = () => {
    setShowCreateModal(false);
  };

  const handleThumbnailUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setThumbnail(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreatePresentation = async (event) => {
    event.preventDefault();

    if (!name.trim()) {
      showError("Presentation name is required.");
      return;
    }

    const newPresentation = {
      id: Date.now(),
      name: name.trim(),
      description: description.trim(),
      thumbnail: thumbnail || "",
      slides: [
        {
          id: 1,
          background: {
            type: "solid",
            value: "#ffffff",
          },
          elements: [],
        },
      ],
    };

    const updatedStore = {
      presentations: [...store.presentations, newPresentation],
    };

    try {
      await updateStore(updatedStore);
      setStore(updatedStore);
      closeCreateModal();
      resetCreateForm();
    } catch (error) {
      showError(error.message);
    }
  };

  const handleCardClick = (presentationId) => {
    navigate(`/presentation/${presentationId}/slide/1`);
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Dashboard</h1>
          <p className={styles.subtitle}>Manage your presentations</p>
        </div>

        <div className={styles.actions}>
          <button className={styles.primaryButton} onClick={openCreateModal}>
            New Presentation
          </button>
          <button className={styles.secondaryButton} onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {loading ? (
        <p className={styles.statusText}>Loading presentations...</p>
      ) : store.presentations.length === 0 ? (
        <div className={styles.emptyState}>
          <p>No presentations yet.</p>
          <button className={styles.primaryButton} onClick={openCreateModal}>
            Create your first presentation
          </button>
        </div>
      ) : (
        <div className={styles.grid}>
          {store.presentations.map((presentation) => (
            <button
              key={presentation.id}
              type="button"
              className={styles.card}
              onClick={() => handleCardClick(presentation.id)}
            >
              <div className={styles.thumbnailWrapper}>
                {presentation.thumbnail ? (
                  <img
                    src={presentation.thumbnail}
                    alt={`${presentation.name} thumbnail`}
                    className={styles.thumbnail}
                  />
                ) : (
                  <div className={styles.thumbnailPlaceholder}>
                    No thumbnail
                  </div>
                )}
              </div>

              <div className={styles.cardContent}>
                <h3 className={styles.cardTitle}>{presentation.name}</h3>
                <p className={styles.cardDescription}>
                  {presentation.description || ""}
                </p>
                <p className={styles.cardMeta}>
                  Slides: {presentation.slides?.length || 0}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {showCreateModal && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h2>Create Presentation</h2>
              <button
                type="button"
                className={styles.closeButton}
                onClick={closeCreateModal}
              >
                ×
              </button>
            </div>
            <form onSubmit={handleCreatePresentation} className={styles.form}>
              <label className={styles.label}>
                Name
                <input
                  className={styles.input}
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Enter presentation name"
                />
              </label>

              <label className={styles.label}>
                Description
                <textarea
                  className={styles.textarea}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Enter presentation description"
                />
              </label>

              <label className={styles.label}>
                Thumbnail
                <input
                  className={styles.input}
                  type="file"
                  accept="image/*"
                  onChange={handleThumbnailUpload}
                />
              </label>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={closeCreateModal}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.primaryButton}>
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardPage;
