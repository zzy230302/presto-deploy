/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useMemo, useState } from "react";

const ErrorContext = createContext(null);

export function ErrorProvider({ children }) {
  const [message, setMessage] = useState("");

  const showError = (msg) => {
    setMessage(msg || "Something went wrong");
  };

  const clearError = () => {
    setMessage("");
  };

  const value = useMemo(
    () => ({
      message,
      showError,
      clearError,
    }),
    [message],
  );

  return (
    <ErrorContext.Provider value={value}>{children}</ErrorContext.Provider>
  );
}

export function useError() {
  const context = useContext(ErrorContext);
  if (!context) {
    throw new Error("useError must be used within an ErrorProvider");
  }
  return context;
}

