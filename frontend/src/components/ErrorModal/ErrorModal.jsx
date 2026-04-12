import { useError } from "../../context/ErrorContext";
import styles from "./ErrorModal.module.css";

function ErrorModal() {
  const { message, clearError } = useError();

  if (!message) {
    return null;
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <h3>Error</h3>
        <p>{message}</p>
        <button onClick={clearError}>Close</button>
      </div>
    </div>
  );
}

export default ErrorModal;
