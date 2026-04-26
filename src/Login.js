import axios from "axios";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Login.css";

const API_BASE = "http://localhost:5001/api";

export default function Login() {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({ name: "", email: "", password: "" });
  const nav = useNavigate();

  const onChange = (key, value) => {
    setData((prev) => ({ ...prev, [key]: value }));
  };

  const submit = async () => {
    if (!data.email || !data.password || (!isLogin && !data.name)) {
      alert("Please fill all required fields");
      return;
    }

    try {
      setLoading(true);

      if (isLogin) {
        const res = await axios.post(`${API_BASE}/auth/login`, {
          email: data.email,
          password: data.password
        });

        localStorage.setItem("token", res.data.token);
        nav("/dashboard");
      } else {
        await axios.post(`${API_BASE}/auth/register`, {
          name: data.name,
          email: data.email,
          password: data.password
        });
        alert("Registration successful. Please login.");
        setIsLogin(true);
      }
    } catch (err) {
      const message = err?.response?.data?.message || "Request failed";
      alert(message);
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setIsLogin((prev) => !prev);
    setData({ name: "", email: "", password: "" });
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <h2>{isLogin ? "Welcome Back" : "Create Account"}</h2>
        <p className="subtitle">
          {isLogin ? "Login to continue" : "Register to start using Study Buddy"}
        </p>

        {!isLogin && (
          <input
            placeholder="Name"
            value={data.name}
            onChange={(e) => onChange("name", e.target.value)}
          />
        )}

        <input
          placeholder="Email"
          value={data.email}
          onChange={(e) => onChange("email", e.target.value)}
        />

        <input
          type="password"
          placeholder="Password"
          value={data.password}
          onChange={(e) => onChange("password", e.target.value)}
        />

        <button onClick={submit} disabled={loading}>
          {loading ? "Please wait..." : isLogin ? "Login" : "Register"}
        </button>

        <p className="switch-auth" onClick={switchMode}>
          {isLogin ? "New here? Register now" : "Already have an account? Login"}
        </p>
      </div>
    </div>
  );
}