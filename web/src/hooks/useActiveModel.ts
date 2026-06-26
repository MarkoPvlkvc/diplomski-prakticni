import { useEffect, useState } from "react";
import { STORAGE_KEYS } from "@/lib/constants";

export type ModelName = "lr" | "rf" | "xgb";

function isModelName(v: unknown): v is ModelName {
  return v === "lr" || v === "rf" || v === "xgb";
}

export function useActiveModel(): [ModelName, (m: ModelName) => void] {
  const [model, setModel] = useState<ModelName>(() => {
    if (typeof localStorage === "undefined") return "xgb";
    const stored = localStorage.getItem(STORAGE_KEYS.activeModel);
    return isModelName(stored) ? stored : "xgb";
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.activeModel, model);
  }, [model]);

  return [model, setModel];
}

export const MODEL_LABELS: Record<ModelName, string> = {
  lr: "Logistička regresija",
  rf: "Slučajna šuma",
  xgb: "XGBoost",
};
