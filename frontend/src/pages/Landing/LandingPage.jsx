import { Link } from "react-router-dom";
import styles from "./LandingPage.module.css";

function LandingPage() {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Presto</h1>
      <p className={styles.lead}>Create and edit presentations.</p>
      <div className={styles.actions}>
        <Link className={styles.link} to="/login">
          Log in
        </Link>
        <Link className={styles.linkSecondary} to="/register">
          Register
        </Link>
      </div>
    </div>
  );
}

export default LandingPage;
