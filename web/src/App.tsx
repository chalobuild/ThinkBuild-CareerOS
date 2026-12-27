import { useEffect } from "react";
import { useAuthStore } from "@/store/auth";

export default function App() {
  const { initialized, bootstrap } = useAuthStore();

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  if (!initialized) {
    return null;
  }

  return null;
}
