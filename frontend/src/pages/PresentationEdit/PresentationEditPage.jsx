import { Link, useParams } from "react-router-dom";
import styles from "./PresentationEditPage.module.css";

function PresentationEditPage() {
  const { presentationId, slideNumber } = useParams();

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.back} to="/dashboard">
          ← Dashboard
        </Link>
        <h1 className={styles.title}>Edit presentation</h1>
      </header>
      <p className={styles.meta}>
        Presentation ID: {presentationId} · Slide: {slideNumber}
      </p>
      <p className={styles.placeholder}>
        Slide editor UI goes here.
      </p>
    </div>
  );
}

export default PresentationEditPage;
