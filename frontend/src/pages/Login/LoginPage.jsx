import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginRequest } from "../../api/auth";
import { useAuth } from "../../context/AuthContext";
import { useError } from "../../context/ErrorContext";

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
    <div>
      <h1>Login</h1>
      <form onSubmit={handleSubmit}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <button type="submit">Login</button>
      </form>

      <p>
        No account? <Link to="/register">Register</Link>
      </p>
    </div>
  );
}

export default LoginPage;
