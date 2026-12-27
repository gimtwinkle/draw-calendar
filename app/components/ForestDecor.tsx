/** 날짜숲: the woods around the calendar in the 에부 and 와리 themes, and what is drawn on the days. */
import {
  Bush,
  Chick,
  EbuLying,
  EbuReading,
  EbuTucked,
  Flower,
  Grass,
  INK,
  Mushroom,
  Sprout,
  WariPeeking,
  dayArt,
  type Friend,
} from "./Characters";
import css from "./ForestDecor.module.css";

/** Leafy edge: round bumps from point to point (sweep 0 bulges down going right). */
function bumps(points: [number, number][], sweep: 0 | 1): string {
  return points
    .slice(1)
    .map(([x, y], i) => {
      const [px, py] = points[i];
      const r = Math.hypot(x - px, y - py) * 0.56;
      return `A${r.toFixed(1)} ${r.toFixed(1)} 0 0 ${sweep} ${x} ${y}`;
    })
    .join("");
}

function Leaves({
  points,
  fill,
  edge,
  close,
}: {
  points: [number, number][];
  fill: string;
  edge: string;
  close: string;
}) {
  const [x, y] = points[0];
  const line = `M${x} ${y}${bumps(points, 0)}`;
  return (
    <>
      <path d={`${line}${close}Z`} fill={fill} />
      <path d={line} fill="none" stroke={edge} strokeWidth="5" strokeLinecap="round" />
    </>
  );
}

const put = (x: number, y: number, s: number, art: React.ReactNode, key?: string) => (
  <g key={key} transform={`translate(${x} ${y}) scale(${s})`}>
    {art}
  </g>
);

function Lantern() {
  return (
    <g stroke="#6B4A36" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M0 -14V0" />
      <path d="M-26 20Q-20 0 0 0Q20 0 26 20Z" fill="#8A6146" />
      <path d="M-19 20H19L22 50Q20 62 0 62Q-20 62 -22 50Z" fill="#FFF3C0" />
      <circle cx="0" cy="41" r="11" fill="#FFD951" stroke="none" />
    </g>
  );
}

/** The tree house; its foot is at (0, 0). */
function TreeHouse() {
  return (
    <g stroke="#7A5138" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <path
        d="M-104 0Q-78 -40 -84 -96Q-104 -120 -128 -132L-112 -152Q-60 -130 -40 -170H60Q80 -130 124 -146L132 -126Q98 -112 92 -84Q88 -36 112 0Z"
        fill="#C39B72"
        stroke="#A67C55"
      />
      <circle cx="28" cy="-98" r="38" fill="#FFF0AE" />
      <circle cx="28" cy="-98" r="38" fill="none" strokeWidth="9" stroke="#A67C55" />
      <path d="M28 -132V-64M-6 -98H62" />
      <path d="M-58 0V-34Q-54 -66 -28 -66Q-2 -66 2 -34V0Z" fill="#FFE58C" />
      <path d="M-38 -60V-2M-18 -60V-2" strokeWidth="3" stroke="#E0BB5C" />
      <circle cx="-46" cy="-28" r="4" fill="#7A5138" stroke="none" />
    </g>
  );
}

function Sign({ children, arrow }: { children: React.ReactNode; arrow?: boolean }) {
  return (
    <g stroke="#7A5138" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-8 0V-92H8V0Z" fill="#B98A62" />
      <path
        d={arrow ? "M-40 -80H28L48 -55L28 -30H-40Z" : "M-38 -84L38 -76L36 -30L-38 -34Z"}
        fill={arrow ? "#FBEBD6" : "#D3A983"}
      />
      {children}
    </g>
  );
}

const Paw = () => (
  <g fill="#F1A48E" stroke="none">
    <ellipse cx="0" cy="-49" rx="10" ry="8" />
    <circle cx="-13" cy="-58" r="4.5" />
    <circle cx="-5" cy="-66" r="4.5" />
    <circle cx="6" cy="-66" r="4.5" />
    <circle cx="14" cy="-58" r="4.5" />
  </g>
);

const HILL = { fill: "#DCE5AE", edge: "#C3D08C" };

function EbuWoods() {
  return (
    <>
      <svg className={`${css.corner} ${css.topLeft}`} viewBox="0 0 560 345">
        {/* a low hill the flowers stand on */}
        <path
          d="M0 232Q60 200 130 222Q220 190 320 232Q420 212 560 258V275H120Q60 270 50 310Q30 340 0 334Z"
          fill={HILL.fill}
        />
        <path d="M0 110Q30 120 72 86L92 112Q40 128 0 178Z" fill="#CDA079" stroke="#A97B58" strokeWidth="5" />
        <Leaves
          points={[
            [60, 90],
            [105, 98],
            [150, 66],
            [140, 30],
          ]}
          fill="#C6D99A"
          edge="#94AF66"
          close="L60 0"
        />
        <Leaves
          points={[
            [248, -6],
            [275, 42],
            [345, 42],
            [420, 40],
            [462, -8],
          ]}
          fill="#FEEDE7"
          edge="#A8765F"
          close=""
        />
        <Leaves
          points={[
            [-10, 92],
            [40, 100],
            [84, 84],
            [128, 52],
            [196, 48],
            [240, 28],
            [268, -10],
          ]}
          fill="#FFD0CD"
          edge="#A8765F"
          close="L-10 -10"
        />
        <path
          d="M252 70Q246 44 274 40Q280 62 252 70L262 56"
          fill="#C6D99A"
          stroke="#94AF66"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        {put(86, 250, 1.18, <Flower edge="#C9925F" />)}
        {put(148, 256, 0.72, <Flower edge="#D98A6F" />)}
        {put(382, 246, 0.95, <Bush />)}
        {put(476, 256, 0.82, <Flower edge="#D98A6F" />)}
        <path d="M242 240l0 8M254 238l0 8" stroke="#F7F8DC" strokeWidth="7" strokeLinecap="round" />
      </svg>
      <svg className={`${css.corner} ${css.topRight}`} viewBox="800 0 399 360">
        <path
          d="M812 254Q860 236 910 240Q930 216 960 246H1100Q1150 226 1199 262V352Q1150 344 1130 320Q1120 262 1060 262H920Q912 300 880 300Q840 296 812 254Z"
          fill={HILL.fill}
        />
        {put(1024, 258, 1, <TreeHouse />)}
        <Leaves
          points={[
            [812, 106],
            [846, 146],
            [904, 150],
            [960, 132],
            [1014, 116],
          ]}
          fill="#C6D99A"
          edge="#94AF66"
          close="Q910 96 812 106"
        />
        <Leaves
          points={[
            [1098, 108],
            [1128, 148],
            [1170, 146],
            [1215, 150],
          ]}
          fill="#C6D99A"
          edge="#94AF66"
          close="V90"
        />
        <Leaves
          points={[
            [1094, -6],
            [1108, 40],
            [1124, 92],
            [1160, 122],
            [1212, 118],
          ]}
          fill="#FFD0CD"
          edge="#F3B3AE"
          close="V-6"
        />
        {put(874, 152, 0.98, <Lantern />)}
        {put(
          1131,
          272,
          0.96,
          <Sign arrow>
            <Paw />
          </Sign>,
        )}
      </svg>
    </>
  );
}

function EbuGround() {
  return (
    <>
      <svg className={`${css.corner} ${css.bottomLeft}`} viewBox="0 1100 420 212">
        <path
          d="M0 1228Q40 1212 80 1238Q200 1214 262 1262Q340 1250 372 1284Q404 1288 414 1312H0Z"
          fill={HILL.fill}
          stroke={HILL.edge}
          strokeWidth="4"
        />
        <g transform="translate(78 1112) scale(.47)">
          <EbuReading />
        </g>
        {put(231, 1244, 0.66, <Mushroom />)}
        {put(64, 1290, 0.7, <Flower edge="#C9925F" />)}
        {put(414, 1246, 0.6, <Flower edge="#D98A6F" />)}
      </svg>
      <svg className={`${css.corner} ${css.bottomRight}`} viewBox="819 1100 380 212">
        <path
          d="M832 1312Q836 1284 870 1282Q900 1234 960 1244Q1060 1222 1120 1246Q1160 1226 1199 1238V1316H832Z"
          fill={HILL.fill}
          stroke={HILL.edge}
          strokeWidth="4"
        />
        <g transform="translate(946 1136) scale(.58)">
          <EbuTucked />
        </g>
        {put(1132, 1292, 0.72, <Flower edge="#C9925F" />)}
        <path d="M962 1274v8M974 1272v8" stroke="#F7F8DC" strokeWidth="7" strokeLinecap="round" />
      </svg>
    </>
  );
}

const LEAF = { fill: "#CBDD93", edge: "#A5C06A" };

function WariWoods() {
  return (
    <>
      <svg className={`${css.corner} ${css.topLeft}`} viewBox="0 0 560 345">
        <Leaves
          points={[
            [300, 80],
            [360, 56],
            [420, 80],
          ]}
          fill="#D9E6A8"
          edge="#D9E6A8"
          close=""
        />
        <path d="M300 80A60 50 0 0 1 418 80ZM436 80A66 58 0 0 1 566 80Z" fill="#D5E4A4" />
        <path
          d="M0 236Q26 180 4 128L34 116Q52 148 86 138L78 156Q40 176 62 240Z"
          fill="#C39B72"
          stroke="#A67C55"
          strokeWidth="5"
        />
        <Leaves
          points={[
            [-10, 70],
            [36, 76],
            [84, 66],
            [128, 74],
            [186, 58],
            [226, 40],
            [276, 30],
            [304, -8],
          ]}
          fill={LEAF.fill}
          edge={LEAF.edge}
          close="L-10 -10"
        />
        <path
          d={`M-10 330V214${bumps(
            [
              [-10, 214],
              [34, 210],
              [74, 232],
              [94, 268],
              [84, 312],
            ],
            1,
          )}Q40 336 -10 330Z`}
          fill={LEAF.fill}
          stroke={LEAF.edge}
          strokeWidth="5"
        />
        {put(40, 312, 0.95, <Flower edge="#D9B25A" />)}
      </svg>
      <svg className={`${css.corner} ${css.topRight}`} viewBox="740 0 459 360">
        {put(1104, 222, 1, <TreeHouse />)}
        <Leaves
          points={[
            [750, -8],
            [776, 34],
            [826, 48],
            [876, 74],
            [926, 72],
            [974, 84],
            [1030, 62],
            [1086, 34],
            [1140, 66],
            [1212, 60],
          ]}
          fill={LEAF.fill}
          edge={LEAF.edge}
          close="V-8"
        />
        {put(998, 82, 0.95, <Lantern />)}
        <path
          d={`M900 236${bumps(
            [
              [900, 236],
              [930, 196],
              [974, 174],
              [1022, 170],
              [1064, 196],
              [1110, 214],
              [1160, 200],
              [1212, 212],
            ],
            1,
          )}V310Q1060 330 960 290Q904 280 900 236Z`}
          fill={LEAF.fill}
          stroke={LEAF.edge}
          strokeWidth="5"
        />
        {put(1000, 226, 0.76, <Flower edge="#D9B25A" />)}
        {put(1040, 224, 0.5, <Flower edge="#D9B25A" />)}
        {put(1158, 306, 0.92, <Flower edge="#D9B25A" />)}
      </svg>
    </>
  );
}

function WariGround() {
  return (
    <>
      <svg className={`${css.corner} ${css.bottomLeft}`} viewBox="0 1100 420 212">
        <path d="M200 1312Q250 1244 340 1262Q390 1278 412 1312Z" fill="#D3E29A" />
        <path
          d={`M-10 1330V1222${bumps(
            [
              [-10, 1222],
              [40, 1198],
              [92, 1186],
              [142, 1212],
              [170, 1252],
            ],
            1,
          )}Q260 1250 330 1272Q356 1290 362 1330Z`}
          fill={LEAF.fill}
          stroke={LEAF.edge}
          strokeWidth="5"
        />
        {put(
          198,
          1290,
          1.05,
          <Sign>
            <path d="M-18 -64L-12 -46L0 -60L10 -45L19 -62" fill="none" stroke="#FFF8EF" strokeWidth="7" />
          </Sign>,
        )}
        {put(268, 1282, 0.82, <Chick />)}
        {put(70, 1290, 0.8, <Flower edge="#D9B25A" />)}
        {put(128, 1300, 0.54, <Flower edge="#D9B25A" />)}
        {put(396, 1254, 0.7, <Grass />)}
      </svg>
      <svg className={`${css.corner} ${css.bottomRight}`} viewBox="819 1100 380 212">
        <path
          d={`M816 1330Q820 1284 856 1276${bumps(
            [
              [856, 1276],
              [900, 1238],
              [950, 1226],
              [996, 1244],
            ],
            1,
          )}Q1080 1222 1130 1232${bumps(
            [
              [1130, 1232],
              [1172, 1206],
              [1212, 1210],
            ],
            1,
          )}V1330Z`}
          fill={LEAF.fill}
          stroke={LEAF.edge}
          strokeWidth="5"
        />
        {put(1088, 1246, 1.04, <Mushroom />)}
        {put(1026, 1268, 0.82, <Mushroom />)}
        {put(940, 1290, 0.78, <Flower edge="#D9B25A" />)}
        {put(1122, 1300, 0.7, <Flower edge="#D9B25A" />)}
      </svg>
    </>
  );
}

/** Behind the page at the top, in front of it along the bottom (the page keeps room for both); taps go through. */
export function Scene({ friend }: { friend: Friend }) {
  return (
    <>
      <div className={css.scene} aria-hidden>
        {friend === "ebu" ? <EbuWoods /> : <WariWoods />}
      </div>
      <div className={`${css.scene} ${css.front}`} aria-hidden>
        {friend === "ebu" ? <EbuGround /> : <WariGround />}
      </div>
    </>
  );
}

/** The character leaning on the row of tabs (or on the year page's title row). */
export function TabFriend({ friend }: { friend: Friend }) {
  return friend === "ebu" ? (
    <EbuLying className={css.lying} />
  ) : (
    <>
      <WariPeeking className={css.peeking} />
      <svg className={css.tabSprout} viewBox="-36 -56 72 58" stroke={INK} aria-hidden>
        <Sprout />
      </svg>
    </>
  );
}

/** On a day, behind its words. */
export function DayArt({ friend, date, plain }: { friend: Friend; date: string; plain: boolean }) {
  const art = dayArt(friend, date, plain);
  if (!art) return null;
  return (
    <svg
      className={art.big ? css.big : css.little}
      viewBox={art.box}
      preserveAspectRatio={art.big ? "xMidYMax meet" : "xMaxYMax meet"}
      aria-hidden
    >
      {art.art}
    </svg>
  );
}
