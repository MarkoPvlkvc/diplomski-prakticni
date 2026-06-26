import { useState } from "react";
import { Waves, Zap, Wind, Sun, FlaskConical, Info } from "lucide-react";
import { Chevron } from "@/components/design/primitives";
import { STORAGE_KEYS } from "@/lib/constants";
import type { FPVInputs } from "@/lib/form-fields";

type SimResult = {
  Tcell_C: number;
  Pel_W: number;
  residual_W: number;
  iterations: number;
  viable: boolean;
  ms: number;
};

type ReasonKey = "Hs" | "Tcell" | "wind" | "G" | "salt" | "edge";

type Reason = {
  ico: React.ReactNode;
  text: string;
  key: ReasonKey;
};

function disagreementReason(v: FPVInputs, formula: SimResult): Reason {
  if (v.wave_height_m >= 0.9)
    return {
      ico: <Waves size={11} />,
      text: `Visoki valovi · Hs ${v.wave_height_m.toFixed(2)} m`,
      key: "Hs",
    };
  if (formula.Tcell_C > 60)
    return {
      ico: <Zap size={11} />,
      text: `Toplinski stres · Tcell ${formula.Tcell_C.toFixed(0)} °C`,
      key: "Tcell",
    };
  if (v.v_ref_ms > 10)
    return {
      ico: <Wind size={11} />,
      text: `Jak vjetar · ${v.v_ref_ms.toFixed(1)} m/s`,
      key: "wind",
    };
  if (v.G_Wm2 < 300)
    return {
      ico: <Sun size={11} />,
      text: `Nisko zračenje · G ${v.G_Wm2.toFixed(0)} W/m²`,
      key: "G",
    };
  if (v.salt_thickness_mm > 0.6)
    return {
      ico: <FlaskConical size={11} />,
      text: `Sol · ${v.salt_thickness_mm.toFixed(2)} mm`,
      key: "salt",
    };
  return { ico: <Info size={11} />, text: "Granične vrijednosti", key: "edge" };
}

type PersonaKey = "technical" | "novice";

const REASON_BODY: Record<ReasonKey, Record<PersonaKey, string>> = {
  Hs: {
    technical:
      "Hs ulazi u formulu kroz koeficijent gibanja modula koji povećava efektivnu apsorpciju zračenja i hlađenje konvekcijom. Iznad ~0.9 m formula brže pada ispod praga pogodnosti nego XGBoost koji modulira odluku preko interakcija s vjetrom i orijentacijom panela. Stvarni terenski podaci često imaju dulje slabe valove pa ML uči složeniji prag.",
    novice:
      "Veliki valovi nakreću ploče pa ih sunce lošije pogađa, a hlade ih neravnomjerno. Klasična formula gleda samo visinu vala i kaže „ne valja”. Naučeni model pak gleda i smjer vjetra i raspored ploča pa može odlučiti da je situacija ipak prihvatljiva.",
  },
  Tcell: {
    technical:
      "Pri Tcell > 60 °C koeficijent temperaturne degradacije nelinearno raste; formula koristi statički nagib od -0.35 %/K, dok modeli (osobito XGBoost) detektiraju zajedničku pojavu visokog G i niske brzine zraka kao odvojeni signal pa se odluke razilaze.",
    novice:
      "Kad su ploče vruće (preko 60 °C), proizvode manje energije. Formula i ML to gledaju različito: formula koristi fiksni gubitak, a ML uoči da do tako visokih temperatura dolazi samo u kombinaciji s drugim faktorima i drugačije procjenjuje.",
  },
  wind: {
    technical:
      "Brzina vjetra ulazi u toplinsku bilancu (k_wind) i u procjenu mehaničkog opterećenja. Iznad ~10 m/s formula podiže α_zraka i ohlađuje module, što paradoksalno popravlja Pel, ali povećava silu na sidrene točke, a ML to vidi kao rizik pogodnosti.",
    novice:
      "Jak vjetar hladi ploče (dobro za snagu), ali jako vuče cijelu konstrukciju (loše za sidra). Klasična formula vidi samo dobru stranu, ML uoči i lošu, pa odluke o pogodnosti mogu biti različite.",
  },
  G: {
    technical:
      "Pri G < 300 W/m² gubici (refleksija, soiling, kabliranje) preuzimaju dominaciju u POA-bilanci. Formula proporcionalno smanjuje Pel i prelazi prag, dok ML, naviknut na nelinearne interakcije, dopušta granične slučajeve uz hladnu vodu i nizak Hs.",
    novice:
      "Pri slaboj sunčevoj svjetlosti gubici (otpori, prljavština) pojedu veliki dio proizvodnje. Formula odmah kaže „nepogodno”. ML zna da ako je more hladno i mirno, neki takvi slučajevi se ipak isplate i može presuditi drugačije.",
  },
  salt: {
    technical:
      "Optička debljina soli k_salt smanjuje transmisiju eksponencijalno. Formula koristi Beer-Lambert s konstantnim k, dok modeli (osobito RF) uče lokalne nelinearnosti, npr. da debela sol uz visoki nagib brže iscuri kišom.",
    novice:
      "Sol na pločama smanjuje koliko svjetla prođe do solarnih ćelija. Formula tu računa jednoliko gubitke, ML uoči da kod nagnutih ploča sol brže pada ili je isperu kiše pa može biti milostiviji.",
  },
  edge: {
    technical:
      "Niti jedna varijabla ne dominira; formula i model gledaju različite kombinacije u graničnom području odluke. Tipičan slučaj za thesis defense, koristan podsjetnik da pragovi nisu apsolutni nego ovise o ostatku konfiguracije.",
    novice:
      "Konfiguracija je vrlo blizu granice pogodnosti, nijedna pojedinačna stvar nije presudna. Formula i ML jednostavno različito vagaju iste podatke. Ovo je zapravo zanimljiv slučaj za raspravu.",
  },
};

export function DisagreementBlock({
  values,
  formula,
}: {
  values: FPVInputs;
  formula: SimResult;
}) {
  const [expanded, setExpanded] = useState(false);
  const r = disagreementReason(values, formula);
  const persona: PersonaKey =
    (localStorage.getItem(STORAGE_KEYS.persona) as PersonaKey) ?? "technical";
  const body = REASON_BODY[r.key][persona] ?? REASON_BODY[r.key].technical;

  return (
    <>
      <button
        onClick={() => setExpanded((e) => !e)}
        className="row"
        style={{
          appearance: "none",
          cursor: "pointer",
          gap: 5,
          marginLeft: "auto",
          fontSize: 11.5,
          color: "var(--warn)",
          background: "var(--warn-bg)",
          border: "1px solid var(--warn-line)",
          padding: "3px 8px 3px 10px",
          borderRadius: 999,
          fontWeight: 500,
        }}
      >
        {r.ico}
        <span style={{ fontWeight: 500 }}>Vjerojatni uzrok:</span>
        {r.text}
        <Chevron open={expanded} size={11} />
      </button>
      {expanded && (
        <div
          style={{
            width: "100%",
            marginTop: 6,
            padding: "12px 14px",
            background: "var(--warn-bg)",
            border: "1px solid var(--warn-line)",
            borderRadius: 10,
            fontSize: 12.5,
            color: "var(--ink-2)",
            lineHeight: 1.6,
          }}
        >
          <div
            className="eyebrow"
            style={{ marginBottom: 6, color: "var(--warn)" }}
          >
            Objašnjenje ·{" "}
            {persona === "technical" ? "tehničko" : "razumljivim jezikom"}
          </div>
          {body}
        </div>
      )}
    </>
  );
}
