import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginRequest } from "../../api/auth";
import { useAuth } from "../../context/AuthContext";
import { useError } from "../../context/ErrorContext";
import styles from "./LoginPage.module.css";

function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { showError } = useError();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      const data = await loginRequest(email, password);
      login(data.token);
      navigate("/dashboard");
    } catch (error) {
      showError(error.message);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <h1 className={styles.title}>Login</h1>
        <p className={styles.subtitle}>Welcome back.</p>

        <form className={styles.form} onSubmit={handleSubmit}>
          <input
            className={styles.input}
            type="email"
            placeholder="Email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <input
            className={styles.input}
            type="password"
            placeholder="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button className={styles.submit} type="submit">
            Login
          </button>
        </form>

        <p className={styles.footer}>
          No account? <Link to="/register">Register</Link>
        </p>
      </div>
    </div>
  );
}

export default LoginPage;
