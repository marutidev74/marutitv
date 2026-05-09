
"use client";

import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Eye, EyeOff } from "lucide-react";
import Image from "next/image";

const API_ENDPOINTS = {
  LOGIN: "/api/v1/auth/login",
  ME: "/api/v1/auth/me",
};

export default function Login() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    fetch(`/api-proxy${API_ENDPOINTS.ME}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        // "x-platform": "iOS",
        "x-domain": "marutitv.com",
      },
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) router.replace("/dashboard");
        else localStorage.removeItem("token");
      })
      .catch(() => localStorage.removeItem("token"));
  }, [router]);

  const handleLogin = async () => {
    if (!username.trim()) return setErrors({ username: "Username required" });

    try {
      setLoading(true);

      const res = await fetch(`/api-proxy${API_ENDPOINTS.LOGIN}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // "x-platform": "iOS",
          "x-domain": "marutitv.com",
        },
        body: JSON.stringify({ identifier: username, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) return setErrors({ api: "Invalid username or password" });
      if (data.data.claim !== "CUSTOMER") return setErrors({ api: "User not allowed" });

      localStorage.setItem("token", data.data.authToken);
      localStorage.setItem("userName", data.data.name);
      localStorage.setItem("userId", data.data.userId);

      router.replace("/dashboard");
    } catch (err) {
      console.error(err);
      setErrors({ api: "Something went wrong" });
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => e.key === "Enter" && handleLogin();

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-r from-blue-600 to-purple-200 p-4">
      <div className="relative bg-white p-8 pt-16 rounded-2xl shadow-xl w-full max-w-sm">
        <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-white p-2 rounded-full shadow-lg">
          <Image src="/logo.jpeg" alt="logo" width={80} height={80} />
        </div>

        <h1 className="text-2xl font-bold text-center mb-2">Welcome</h1>
        <p className="text-gray-500 text-center mb-6">Login to continue</p>

        {errors.api && <p className="text-red-500 text-center mb-4">{errors.api}</p>}

        <div className="relative mb-4">
          <input
            type="text"
            value={username}
            onChange={(e) => { setUsername(e.target.value); setErrors({}); }}
            onKeyDown={handleKeyPress}
            placeholder=" "
            className={`peer w-full border rounded-lg p-3 pt-5 focus:outline-none ${errors.username ? "border-red-500" : "border-gray-300 focus:border-blue-500"
              }`}
          />
          <label className="absolute left-3 top-4 bg-white px-1 text-gray-700 transition-all
            peer-focus:-top-2 peer-focus:text-xs peer-focus:text-blue-500
            peer-[&:not(:placeholder-shown)]:-top-2 peer-[&:not(:placeholder-shown)]:text-xs">
            Username
          </label>
        </div>

        <div className="relative mb-4">
          <input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => { setPassword(e.target.value); setErrors({}); }}
            onKeyDown={handleKeyPress}
            placeholder=" "
            className="peer w-full border border-gray-300 rounded-lg p-3 pt-5 pr-10 focus:outline-none focus:border-blue-500"
          />
          <label className="absolute left-3 top-4 bg-white px-1 text-gray-700 transition-all
            peer-focus:-top-2 peer-focus:text-xs peer-focus:text-blue-500
            peer-[&:not(:placeholder-shown)]:-top-2 peer-[&:not(:placeholder-shown)]:text-xs">
            Password
          </label>
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
          >
            {showPassword ? <Eye size={20} /> : <EyeOff size={20} />}
          </button>
        </div>

        <button
          onClick={handleLogin}
          disabled={loading}
          className="w-full mt-2 bg-gradient-to-r from-blue-500 to-purple-500 text-white p-3 rounded-lg disabled:opacity-50"
        >
          {loading ? "Logging in..." : "Login"}
        </button>
      </div>
    </div>
  );
}