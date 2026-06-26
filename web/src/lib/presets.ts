// Physical-intuition presets. Values are plausible mid-range starting points;
// tune them after calibration against real site data.
import type { FPVInputs } from "./form-fields";
import { FPV_DEFAULTS } from "./form-fields";

export type Preset = {
  id: string;
  label: string;
  description: string;
  inputs: FPVInputs;
};

export const PRESETS: Preset[] = [
  {
    id: "adriatic-summer",
    label: "Jadransko ljeto",
    description: "Umjereni mediteranski uvjeti: visoko sunčevo zračenje, toplo more, niski valovi.",
    inputs: { ...FPV_DEFAULTS, G_Wm2: 900, Tair_C: 28, Tsea_C: 25, Tsky_C: 10, v_ref_ms: 4, wave_height_m: 0.3, tilt_deg: 30 },
  },
  {
    id: "north-sea-winter",
    label: "Sjeverno more, zima",
    description: "Teški uvjeti otvorenog mora: nisko sunčevo zračenje, hladno more i zrak, jak vjetar, veliki valovi.",
    inputs: { ...FPV_DEFAULTS, G_Wm2: 200, Tair_C: 0, Tsea_C: 5, Tsky_C: -10, v_ref_ms: 12, wave_height_m: 1.2, tilt_deg: 30 },
  },
  {
    id: "tropical",
    label: "Tropski ekvatorijalac",
    description: "Maksimalni toplinski stres + sunčevo zračenje: visoke temperature posvuda, mali nagib.",
    inputs: { ...FPV_DEFAULTS, G_Wm2: 1100, Tair_C: 35, Tsea_C: 30, Tsky_C: 25, v_ref_ms: 6, wave_height_m: 0.5, tilt_deg: 15 },
  },
  {
    id: "calm-cool",
    label: "Mirno i hladno",
    description: "Gotovo idealni uvjeti: umjereno sunčevo zračenje, svježi okoliš, vrlo slab vjetar i valovi.",
    inputs: { ...FPV_DEFAULTS, G_Wm2: 700, Tair_C: 18, Tsea_C: 16, Tsky_C: 0, v_ref_ms: 2, wave_height_m: 0.1, tilt_deg: 25 },
  },
];
