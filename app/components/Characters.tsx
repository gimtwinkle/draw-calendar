/**
 * The app's characters, 에부 (the cat) and 와리 (the dog), and the small things around them. Drawn from the
 * brand's own SVGs (the heads keep their 1254 box, scaled down); the poses only add bodies, paws and what they hold.
 */
import type { ReactNode } from "react";

export const INK = "#573724";
const CREAM = "#FBF6F2";
const GREY = "#BCA69E";
const TAN = "#D9B39D";
const PINK = "#FBC6C1";
const TONGUE = "#FAA191";

/** the shared outline */
function Lines({ children, w = 6 }: { children: ReactNode; w?: number }) {
  return (
    <g fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </g>
  );
}

type Mouth = "open" | "small";

/** 에부's faces */
type Mood = "awake" | "asleep" | "happy" | "wink" | "shiny" | "wow";

/** 에부: a grey patch over one ear, a tan stripe, pink cheeks */
export function EbuHead({ mood = "awake", mouth }: { mood?: Mood; mouth?: Mouth }) {
  const round = mood === "shiny" || mood === "wow" ? 36 : 28;
  const head =
    "M335 448Q328 330 372 240Q388 210 415 212Q450 214 558 328Q625 318 691 327Q800 214 843 214Q868 214 882 245Q912 330 905 435Q950 500 950 570Q945 680 845 738Q750 786 625 790Q490 786 395 740Q294 680 293 570Q294 505 335 448Z";
  return (
    <g transform="translate(-37.6 -33.4) scale(.265)">
      <path fill={CREAM} d={head} />
      <path fill={GREY} d="M637 325Q632 440 735 500Q840 550 932 480L905 435Q912 330 882 245Q868 214 843 214Q800 214 691 327Z" />
      <path fill={TAN} d="M571 328V387Q573 420 590 420Q606 412 611 326Z" />
      <path fill={PINK} d="M421 281Q400 300 387 411Q420 380 500 350Q465 300 421 281ZM827 283Q790 310 750 350Q810 370 857 412Q862 330 840 290Q835 282 827 283Z" />
      <ellipse fill={PINK} cx="436" cy="617" rx="54" ry="45" />
      <ellipse fill={PINK} cx="809" cy="616" rx="54" ry="45" />
      <Lines w={26}>
        <path d={head} />
        <path strokeWidth="20" d="M262 557L350 561M268 638L350 619M900 562L980 551M897 618L970 638" />
        {mouth === "open" && <path fill={TONGUE} strokeWidth="18" d="M594 604Q600 680 628 680Q658 680 663 604Q640 606 627 593Q614 606 594 604Z" />}
        {mood === "wow" ? (
          <ellipse fill={TONGUE} strokeWidth="18" cx="627" cy="632" rx="22" ry="28" />
        ) : (
          <path strokeWidth="18" d="M582 594Q606 612 627 584Q650 612 673 594" />
        )}
        {mood === "asleep" && <path strokeWidth="20" d="M488 546Q520 578 552 546M704 542Q736 574 768 542" />}
        {mood === "happy" && <path strokeWidth="22" d="M486 566Q520 522 554 566M702 562Q736 518 770 562" />}
        {mood === "wink" && <path strokeWidth="22" d="M702 562Q736 518 770 562" />}
      </Lines>
      <g fill={INK}>
        {mood !== "asleep" && mood !== "happy" && <circle cx="520" cy="554" r={round} />}
        {mood !== "asleep" && mood !== "happy" && mood !== "wink" && <circle cx="736" cy="549" r={round} />}
        <ellipse cx="627" cy="567" rx="23" ry="16" />
      </g>
      {round > 28 && (
        <g fill="#fff">
          <circle cx="532" cy="541" r="13" />
          <circle cx="748" cy="536" r="13" />
          <circle cx="509" cy="568" r="7" />
          <circle cx="725" cy="563" r="7" />
        </g>
      )}
    </g>
  );
}

/** 와리: white and fluffy, ears up */
export function WariHead({ asleep, mouth, back }: { asleep?: boolean; mouth?: Mouth; back?: boolean }) {
  return (
    <g transform="translate(-42.1 -37.3) scale(.27)">
      <Lines w={26}>
        <path
          fill={CREAM}
          d="M338 412L296 402Q302 450 334 484L276 500Q300 528 342 536Q308 572 294 616L342 604Q322 650 327 706L374 688Q370 720 377 750L412 727Q410 750 417 768L448 742Q455 765 476 770L506 750Q640 800 770 750L806 772Q818 750 820 724L860 738Q866 705 862 690L904 712Q908 680 900 640L944 664Q940 610 912 576L966 570Q945 530 908 508Q955 490 974 448L914 452Q945 410 947 358L906 384Q895 260 852 182Q835 155 806 180Q740 235 690 332L686 304L670 310Q668 285 648 266Q620 290 616 320Q595 300 564 298L572 350Q500 240 425 195Q400 180 385 205Q340 290 338 412Z"
        />
      </Lines>
      {!back && (
        <>
          <g fill="#FFC5B7">
            <path d="M418 264Q390 330 384 445Q420 395 480 376L460 357L496 354Q460 290 418 264ZM822 244Q780 280 743 344Q780 343 800 355L776 387Q830 387 865 413Q862 320 822 244Z" />
            <ellipse cx="452" cy="643" rx="50" ry="45" />
            <ellipse cx="813" cy="627" rx="50" ry="45" />
          </g>
          <Lines w={18}>
            <path strokeWidth="13" d="M450 468Q480 440 520 440M518 392Q550 394 574 420M694 410Q715 380 755 368" />
            {mouth !== "small" && !asleep && <path fill={TONGUE} d="M610 650Q615 715 640 715Q664 712 669 648Q650 650 637 634Q625 650 610 650Z" />}
            <path d="M597 636Q620 650 637 622Q656 650 680 632" />
            {asleep && <path strokeWidth="21" d="M492 568Q525 600 558 568M706 558Q738 590 770 558" />}
          </Lines>
          <g fill={INK}>
            {!asleep && (
              <>
                <circle cx="525" cy="573" r="29" />
                <circle cx="738" cy="561" r="29" />
              </>
            )}
            <ellipse cx="635" cy="597" rx="34" ry="22" />
          </g>
        </>
      )}
    </g>
  );
}

/** the checked scarf, tied on the left: pink for 에부, grey for 와리 */
function Scarf({ friend }: { friend: Friend }) {
  const [cloth, check] = friend === "ebu" ? ["#FBD9D5", "#F19DA0"] : ["#EFEBE9", "#A29B99"];
  return (
    <>
      <Lines>
        <path fill={cloth} d="M92 176Q66 166 60 184Q64 192 78 188Q66 198 72 208Q88 208 96 184Z" />
        <path fill={cloth} d="M94 172H164L129 212Z" />
      </Lines>
      <path
        fill={check}
        opacity=".55"
        d="M106 176H114V194L106 185ZM124 176H133V206L129 209L124 204ZM143 176H151V186L143 195ZM101 181H157L151 188H107ZM113 194H145L138 201H119Z"
      />
    </>
  );
}

/** sitting up, paws at the sides; the head goes on top */
function Body({ friend, back }: { friend: Friend; back?: boolean }) {
  return (
    <>
      <Lines>
        {friend === "ebu" ? (
          <>
            <path fill={CREAM} d="M168 230Q216 232 216 194Q214 174 199 177Q188 182 194 200Q192 208 172 208Z" />
            <path fill={GREY} d="M194 200Q188 182 199 177Q214 174 216 194Z" />
          </>
        ) : (
          <path fill={CREAM} d="M86 230Q52 234 38 222L46 214Q32 210 34 198L44 196Q38 182 46 172Q58 192 80 200Z" />
        )}
        <path fill={CREAM} d="M79 158Q52 175 58 195Q64 207 78 200Q74 234 101 234Q119 234 128 224Q139 236 155 234Q181 232 178 201Q194 207 199 193Q203 175 178 158Z" />
      </Lines>
      {friend === "ebu" && <path fill={GREY} d="M81 208Q94 208 95 219Q94 229 87 229Q80 222 81 208Z" />}
      {!back && <Scarf friend={friend} />}
    </>
  );
}

/** z z, going up to the right from (x, y) */
function Zz({ x, y }: { x: number; y: number }) {
  return (
    <g fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${x} ${y}h15l-15 17h16`} />
      <path d={`M${x + 32} ${y - 22}h12l-12 14h13`} />
    </g>
  );
}

const Sparks = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path transform={s === 1 ? undefined : `translate(${x * (1 - s)} ${y * (1 - s)}) scale(${s})`} d={`M${x} ${y}l3 -20M${x + 17} ${y + 7}l12 -17M${x + 29} ${y + 21}l18 -9`} stroke="#FBC73B" strokeWidth="8" strokeLinecap="round" fill="none" />
);

/** between the ears */
function Hat() {
  return (
    <g transform="translate(35 17) scale(.72)">
    <Lines w={8}>
      <path fill="#F08A7C" d="M82 58Q98 14 140 14Q176 16 196 42Q180 40 172 62Z" />
      <path fill="#fff" d="M76 54Q124 38 176 58Q184 72 172 76Q124 58 82 74Q70 68 76 54Z" />
      <circle fill="#fff" cx="199" cy="46" r="13" />
    </Lines>
    </g>
  );
}

function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <Lines>
        <path fill="#B98058" d="M-9 92h18v22h-18Z" />
        <path fill="#86AD62" stroke="#4F7040" d="M0 4L26 36Q22 42 16 40L38 66Q34 74 26 71L46 96Q0 106 -46 96L-26 71Q-34 74 -38 66L-16 40Q-22 42 -26 36Z" />
        <path fill="#FBD15B" stroke="#C98D2B" strokeWidth="4" d="M0 -20L6 -7L20 -5L10 5L12 19L0 12L-12 19L-10 5L-20 -5L-6 -7Z" />
        <g stroke="none">
          <circle cx="-8" cy="44" r="5" fill="#F08A7C" />
          <circle cx="12" cy="60" r="5" fill="#FBD15B" />
          <circle cx="-16" cy="80" r="5" fill="#FBD15B" />
          <circle cx="18" cy="84" r="5" fill="#F08A7C" />
        </g>
      </Lines>
    </g>
  );
}

type Pose = { box: string; art: ReactNode };

/** 에부 on the days */
const EBU: Record<string, Pose> = {
  nap: {
    box: "20 0 262 176",
    art: (
      <>
        <Lines>
          <path fill={CREAM} d="M176 180Q168 104 218 108Q250 112 254 146Q276 146 276 164Q276 178 258 178Z" />
          <path fill={GREY} stroke="none" d="M206 109Q240 104 249 134Q222 146 206 109Z" />
          <path d="M254 146Q240 146 236 158" />
        </Lines>
        <g transform="translate(0 28) scale(1 .9)">
          <EbuHead mood="asleep" />
        </g>
        <Zz x={214} y={52} />
      </>
    ),
  },
  letter: {
    box: "22 10 226 230",
    art: (
      <>
        <Body friend="ebu" />
        <EbuHead mood="happy" mouth="open" />
        <Lines>
          <path fill="#FFC9C3" d="M92 162L166 156L172 206L98 212Z" />
          <path stroke="#E8958D" strokeWidth="4" d="M92 162L134 184L166 156" />
          <ellipse fill={CREAM} cx="90" cy="198" rx="17" ry="14" />
          <ellipse fill={CREAM} cx="176" cy="192" rx="17" ry="14" />
          <path fill="#fff" strokeWidth="4" d="M214 34Q222 22 233 30Q246 32 242 44Q242 56 229 54Q216 58 213 48Q206 40 214 34Z" />
          <circle fill="#fff" strokeWidth="4" cx="211" cy="66" r="4" />
        </Lines>
      </>
    ),
  },
  santa: {
    box: "-62 6 312 180",
    art: (
      <>
        <Tree x={-10} y={64} s={0.98} />
        <g transform="translate(6 6)">
          <EbuHead mouth="open" />
          <Hat />
        </g>
        <path fill="#fff" stroke="#CFC6C2" strokeWidth="4" d="M-56 186Q-60 162 -36 166Q-20 152 0 164Q24 150 46 164Q76 152 98 166Q128 152 154 166Q184 152 206 164Q236 154 244 186Z" />
      </>
    ),
  },
  wave: {
    box: "22 10 226 230",
    art: (
      <>
        <Body friend="ebu" />
        <EbuHead mood="wink" mouth="open" />
        <Lines>
          <path fill={CREAM} d="M178 196Q184 172 202 158Q218 150 226 162Q230 174 214 184Q202 194 196 208" />
        </Lines>
        <Sparks x={228} y={60} s={0.6} />
      </>
    ),
  },
  yarn: {
    box: "22 10 226 230",
    art: (
      <>
        <Body friend="ebu" />
        <EbuHead mood="shiny" />
        <Lines>
          <path d="M160 226Q186 240 206 230T236 232" stroke="#E58F92" />
          <circle fill="#F5A7A8" cx="129" cy="202" r="30" />
          <path stroke="#fff" strokeWidth="4" opacity=".8" d="M106 192Q128 178 150 188M102 206Q128 190 156 202M108 218Q132 204 153 216" />
          <ellipse fill={CREAM} cx="96" cy="200" rx="16" ry="14" />
          <ellipse fill={CREAM} cx="162" cy="200" rx="16" ry="14" />
        </Lines>
      </>
    ),
  },
  peek: {
    box: "22 10 212 186",
    art: (
      <>
        <EbuHead mood="wow" />
        <Lines>
          <path d="M40 190H216" />
          <ellipse fill={CREAM} cx="84" cy="178" rx="22" ry="15" />
          <ellipse fill={CREAM} cx="172" cy="178" rx="22" ry="15" />
        </Lines>
      </>
    ),
  },
  cocoa: {
    box: "22 -14 226 254",
    art: (
      <>
        <Body friend="ebu" />
        <EbuHead mood="happy" />
        <Lines>
          <path fill="none" d="M156 190Q176 188 172 204Q168 214 154 210" />
          <path fill="#F5A7A8" d="M100 180H158L154 220Q129 228 104 220Z" />
          <ellipse fill="#8A5B44" cx="129" cy="180" rx="29" ry="7" />
          <ellipse fill={CREAM} cx="98" cy="204" rx="16" ry="14" />
          <ellipse fill={CREAM} cx="164" cy="204" rx="16" ry="14" />
        </Lines>
        <path fill="#F08A7C" d="M218 26Q196 8 206 -4Q214 -10 218 0Q224 -10 232 -4Q240 8 218 26Z" />
      </>
    ),
  },
};

/** 와리 on the days */
const WARI: Record<string, Pose> = {
  peek: {
    box: "22 0 228 196",
    art: (
      <>
        <WariHead />
        <Lines>
          <path d="M44 190H212" />
          <ellipse fill={CREAM} cx="88" cy="177" rx="22" ry="15" />
          <ellipse fill={CREAM} cx="168" cy="177" rx="22" ry="15" />
        </Lines>
      </>
    ),
  },
  water: {
    box: "22 0 284 238",
    art: (
      <>
        <Body friend="wari" />
        <WariHead />
        <Lines>
          <path fill="none" d="M168 176Q176 142 200 172" />
          <path fill="#FFDD74" d="M150 176H206L202 220Q178 226 154 220Z" />
          <path fill="#FFDD74" d="M205 196L230 170L238 178L204 212Z" />
          <ellipse fill={CREAM} cx="150" cy="202" rx="19" ry="14" />
          <path stroke="#93BEDD" strokeWidth="6" d="M246 164L256 158M250 178L264 178M268 164L277 172M276 188L280 198" />
        </Lines>
        <g transform="translate(268 236) scale(1.05)">
          <Sprout />
        </g>
      </>
    ),
  },
  sleep: {
    box: "22 0 274 176",
    art: (
      <>
        <Lines>
          <path fill={CREAM} d="M150 174Q150 98 208 104Q256 112 258 148Q284 144 286 160Q286 174 262 174Z" />
        </Lines>
        <g transform="translate(0 48) scale(1 .73)">
          <WariHead asleep />
        </g>
        <Lines>
          <path d="M30 174H270" />
        </Lines>
        <Zz x={212} y={44} />
      </>
    ),
  },
  look: {
    box: "22 0 252 238",
    art: (
      <>
        <Body friend="wari" />
        <WariHead />
        <Lines>
          <path stroke="#B98058" strokeWidth="11" d="M208 178L190 210" />
          <circle fill="#D9ECF5" stroke="#B98058" strokeWidth="10" cx="224" cy="150" r="31" />
          <circle stroke={INK} strokeWidth="4" cx="224" cy="150" r="38" />
          <path stroke="#fff" strokeWidth="7" d="M210 146Q214 134 226 133" />
          <ellipse fill={CREAM} cx="188" cy="208" rx="19" ry="14" />
        </Lines>
      </>
    ),
  },
  tree: {
    box: "22 0 296 238",
    art: (
      <>
        <Tree x={252} y={66} s={1.42} />
        <Body friend="wari" />
        <WariHead />
        <Lines>
          <path fill={CREAM} d="M176 178Q204 164 222 174Q232 186 218 194Q200 196 182 206" />
        </Lines>
      </>
    ),
  },
  santa: {
    box: "22 0 272 238",
    art: (
      <>
        <Body friend="wari" />
        <WariHead />
        <Hat />
        <Lines>
          <path fill="#F4A08C" d="M160 178H234V230H160Z" />
          <path fill="#F4A08C" d="M154 164H240V182H154Z" />
          <path stroke="#FFDD74" strokeWidth="11" strokeLinecap="butt" d="M197 167V227" />
          <path fill="#FFDD74" strokeWidth="4" d="M197 162Q176 138 172 152Q172 162 197 163Q222 162 222 152Q218 138 197 162Z" />
          <ellipse fill={CREAM} cx="152" cy="210" rx="19" ry="14" />
        </Lines>
        <Sparks x={238} y={58} />
      </>
    ),
  },
  book: {
    box: "22 0 228 238",
    art: (
      <>
        <Body friend="wari" />
        <WariHead />
        <Book fill="#FFDD74" />
      </>
    ),
  },
  spark: {
    box: "22 0 246 238",
    art: (
      <>
        <Lines>
          <path stroke="#B98058" strokeWidth="6" d="M206 172L228 78" />
        </Lines>
        <Body friend="wari" back />
        <WariHead back />
        <Lines>
          <path fill={CREAM} d="M180 184Q196 160 208 166Q220 174 200 200" />
        </Lines>
        <path stroke="#FBC73B" strokeWidth="8" strokeLinecap="round" d="M232 50V30M232 66V84M216 58H200M248 58H264M221 46L210 34M243 46L254 34M243 70L254 82M221 70L212 80" />
      </>
    ),
  },
};

function Book({ fill }: { fill: string }) {
  return (
    <Lines>
      <path fill={fill} d="M128 172Q106 156 80 164V212Q106 206 128 220Q150 206 176 212V164Q150 156 128 172Z" />
      <path strokeWidth="4" d="M128 172V220" />
      <ellipse fill={CREAM} cx="78" cy="200" rx="15" ry="14" />
      <ellipse fill={CREAM} cx="178" cy="200" rx="15" ry="14" />
    </Lines>
  );
}

/* ---------- small things; each stands on (0, 0) ---------- */

export function Grass() {
  return (
    <g fill="#BCD58A">
      <path d="M-3 0Q-6 -18 0 -30Q8 -18 4 0Z" />
      <path d="M-8 0Q-22 -8 -24 -21Q-9 -18 -4 0Z" />
      <path d="M8 0Q22 -8 24 -21Q10 -18 5 0Z" />
    </g>
  );
}

export function Bush() {
  return (
    <g fill="#BCD58A" stroke="#93AF63" strokeWidth="4" strokeLinejoin="round">
      <path d="M-4 0Q-40 -4 -42 -24Q-18 -30 -4 -6Z" />
      <path d="M4 0Q40 -4 42 -24Q18 -30 4 -6Z" />
      <path d="M0 0Q-20 -24 0 -46Q20 -24 0 0Z" />
    </g>
  );
}

export function Flower({ edge = "#D98A6F", petal = "#FFFDF8" }: { edge?: string; petal?: string }) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M0 0V-34" stroke="#8FAA62" strokeWidth="6" />
      <path d="M0 -4Q-28 -4 -30 -22Q-8 -24 0 -4ZM0 -4Q28 -4 30 -22Q8 -24 0 -4Z" fill="#BCD58A" stroke="#8FAA62" strokeWidth="4" />
      <g transform="translate(0 -56)">
        <path
          d="M0 -28Q12 -28 13 -13Q28 -14 28 0Q26 12 14 12Q12 28 -1 27Q-13 26 -14 12Q-28 12 -28 -1Q-26 -14 -13 -13Q-12 -28 0 -28Z"
          fill={petal}
          stroke={edge}
          strokeWidth="5"
        />
        <circle r="8" fill="#FFD75E" />
      </g>
    </g>
  );
}

export function Sprout({ soil }: { soil?: boolean }) {
  return (
    <g stroke="#6F9148" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
      {soil && <ellipse cx="0" cy="0" rx="42" ry="10" fill="#E3BFA0" stroke="none" />}
      <path d="M0 -2V-26" fill="none" />
      <path d="M0 -26Q-34 -22 -34 -46Q-6 -52 0 -26ZM0 -26Q34 -22 34 -46Q6 -52 0 -26Z" fill="#B5D27F" />
    </g>
  );
}

export function Mushroom() {
  return (
    <g stroke="#8A5B44" strokeWidth="5" strokeLinejoin="round">
      <path d="M-13 -34Q-10 -12 -15 0H15Q10 -12 13 -34Z" fill="#FFF3E2" />
      <path d="M-42 -36Q-40 -78 0 -80Q40 -78 42 -36Q0 -24 -42 -36Z" fill="#F5A79A" />
      <g fill="#FFF3E2" stroke="none">
        <circle cx="-18" cy="-52" r="7" />
        <circle cx="8" cy="-64" r="6" />
        <circle cx="22" cy="-46" r="6" />
      </g>
    </g>
  );
}

function Butterfly() {
  return (
    <g stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" fill="#FFE071">
      <path d="M0 0Q-26 -28 -31 -10Q-32 4 -14 5Q-22 22 -10 22Q-1 20 0 2Q8 22 17 17Q25 12 14 3Q32 -2 28 -16Q18 -28 0 0Z" />
      <path d="M0 -2L-4 -18M1 -2L9 -18" fill="none" strokeWidth="3" />
    </g>
  );
}

function SnowBaby() {
  return (
    <Lines>
      <path fill={CREAM} d="M-38 0Q-46 -36 -24 -46Q-40 -88 0 -92Q40 -88 24 -46Q46 -36 38 0" />
      <path fill="#F5A79A" d="M-32 -52Q0 -38 32 -52Q40 -40 32 -32Q0 -20 -32 -32Q-40 -40 -32 -52Z" />
      <g fill={INK} stroke="none">
        <circle cx="-12" cy="-68" r="4" />
        <circle cx="12" cy="-68" r="4" />
        <ellipse cx="0" cy="-62" rx="4" ry="3" />
      </g>
    </Lines>
  );
}

export function Chick() {
  return (
    <g stroke="#9A7434" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <path fill="#FFE071" d="M-32 -30Q-34 -58 -4 -60Q20 -60 26 -38Q42 -44 40 -28Q40 -2 6 -2Q-30 -2 -32 -30Z" />
      <path fill="none" strokeWidth="4" d="M8 -28Q20 -18 28 -30" />
      <g fill={INK} stroke="none">
        <circle cx="-18" cy="-38" r="3.5" />
        <circle cx="2" cy="-38" r="3.5" />
      </g>
      <path fill="#F5A04A" stroke="none" d="M-13 -34H-3L-8 -27Z" />
    </g>
  );
}

/* ---------- what each day gets ---------- */

const at = (x: number, y: number, s: number, art: ReactNode) => <g transform={`translate(${x} ${y}) scale(${s})`}>{art}</g>;

/** something small in the corner instead of a character */
const THINGS: Record<string, Pose> = {
  grass: { box: "-26 -32 52 32", art: <Grass /> },
  bush: { box: "-46 -50 92 52", art: <Bush /> },
  flower: { box: "-34 -88 68 90", art: <Flower edge="#E08A78" /> },
  daisy: { box: "-34 -88 68 90", art: <Flower edge="#D9B25A" petal="#FFF3C4" /> },
  butterfly: {
    box: "-60 -150 130 152",
    art: (
      <>
        {at(-14, 0, 1, <Flower edge="#E08A78" />)}
        {at(34, -118, 1, <Butterfly />)}
      </>
    ),
  },
  flutter: {
    box: "-60 -110 130 112",
    art: (
      <>
        {at(20, -78, 1.1, <Butterfly />)}
        <path d="M-52 -14Q-30 -20 -12 -36T10 -54" stroke="#9A7B69" strokeWidth="4" strokeDasharray="9 9" strokeLinecap="round" fill="none" />
        {at(48, 0, 0.7, <Grass />)}
      </>
    ),
  },
  sprout: { box: "-60 -56 120 68", art: <Sprout soil /> },
  sprouting: {
    box: "-60 -100 120 112",
    art: (
      <>
        <Sprout soil />
        <Sparks x={4} y={-68} />
      </>
    ),
  },
  mushroom: {
    box: "-76 -84 152 86",
    art: (
      <>
        {at(-54, 0, 0.8, <Grass />)}
        {at(56, 0, 0.8, <Grass />)}
        <Mushroom />
      </>
    ),
  },
  snow: {
    box: "-76 -98 152 100",
    art: (
      <>
        {at(-56, 0, 0.7, <Grass />)}
        {at(58, 0, 0.7, <Grass />)}
        <SnowBaby />
      </>
    ),
  },
};

export type Friend = "ebu" | "wari";

/** By the day of the month; Christmas and the year's end only in December. */
const DAYS: Record<Friend, Record<number, string>> = {
  ebu: { 2: "bush", 4: "nap", 5: "daisy", 8: "wave", 10: "daisy", 13: "letter", 14: "bush", 17: "yarn", 19: "butterfly", 22: "peek", 23: "flower", 28: "cocoa", 29: "flower", 31: "bush" },
  wari: { 1: "sprouting", 3: "peek", 5: "flutter", 8: "water", 11: "sprout", 13: "sleep", 17: "look", 20: "mushroom", 28: "book" },
};
const DECEMBER: Record<Friend, Record<number, string>> = {
  ebu: { 25: "santa" },
  wari: { 24: "tree", 25: "santa", 26: "snow", 31: "spark" },
};

/** What is drawn on a day (YYYY-MM-DD). With `plain` (written on, or another month's) nothing big. */
export function dayArt(friend: Friend, date: string, plain: boolean): (Pose & { big: boolean }) | null {
  const day = Number(date.slice(8));
  const id = (date.slice(5, 7) === "12" && DECEMBER[friend][day]) || DAYS[friend][day] || (friend === "wari" ? "grass" : "");
  const pose = (friend === "ebu" ? EBU : WARI)[id];
  if (pose && !plain) return { ...pose, big: true };
  if (!pose && id && (!plain || id === "grass" || id === "bush")) return { ...THINGS[id], big: !/grass|bush|daisy|flower/.test(id) };
  return friend === "wari" ? { ...THINGS.grass, big: false } : null;
}

/* ---------- larger ones, for the page around the calendar ---------- */

/** 에부 lying along a line (the bottom of the box) */
export function EbuLying({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="20 12 322 182" aria-hidden>
      <Lines>
        <path fill={CREAM} d="M150 174Q138 74 236 66Q322 70 332 134Q336 176 300 178Q270 178 262 170Z" />
        <path fill={GREY} stroke="none" d="M256 71Q312 78 326 122Q276 136 256 71Z" />
        <path fill={PINK} d="M206 72Q222 64 238 66Q250 116 214 166L190 158Z" />
        <path stroke="#F19DA0" strokeWidth="8" strokeLinecap="butt" opacity=".6" d="M213 90L242 94M209 112L240 117M202 134L230 141M222 70Q230 110 204 160" />
      </Lines>
      <EbuHead />
      <Lines>
        <path d="M60 174H296" />
        <ellipse fill={CREAM} cx="78" cy="175" rx="31" ry="16" />
        <ellipse fill={CREAM} cx="198" cy="172" rx="28" ry="18" />
      </Lines>
    </svg>
  );
}

/** 에부 reading on a stump */
export function EbuReading() {
  return (
    <>
      <g stroke="#7A5138" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
        <path fill="#B98A62" d="M52 226Q56 262 36 284H220Q200 262 204 226Z" />
        <ellipse fill="#E8C79C" cx="128" cy="224" rx="80" ry="15" />
        <path fill="none" strokeWidth="4" d="M92 252V268M150 248V270" />
      </g>
      <Body friend="ebu" />
      <EbuHead />
      <Book fill="#F5A79A" />
    </>
  );
}

/** 에부 asleep under a gingham blanket */
export function EbuTucked() {
  return (
    <>
      <path fill="#fff" stroke="#D8CDC6" strokeWidth="5" d="M20 190Q-6 186 4 166Q14 146 40 156H120V190Z" />
      <g transform="rotate(-6 128 110)">
        <EbuHead mood="asleep" />
      </g>
      <clipPath id="ebu-blanket">
        <path d="M158 192Q164 88 244 86Q326 88 334 192Z" />
      </clipPath>
      <path fill="#FFC9C3" d="M158 192Q164 88 244 86Q326 88 334 192Z" />
      <g clipPath="url(#ebu-blanket)" stroke="#fff" strokeWidth="13" opacity=".6">
        <path d="M178 70V200M212 70V200M246 70V200M280 70V200M314 70V200M140 106H340M140 138H340M140 170H340" />
      </g>
      <Lines>
        <path d="M158 192Q164 88 244 86Q326 88 334 192Z" />
      </Lines>
      <Zz x={250} y={50} />
    </>
  );
}

/** 와리 looking over an edge (the bottom of the box), with a chick */
export function WariPeeking({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="22 2 346 194" aria-hidden>
      <WariHead mouth="open" />
      <Lines>
        <path d="M44 190H212" />
        <ellipse fill={CREAM} cx="88" cy="178" rx="24" ry="15" />
        <ellipse fill={CREAM} cx="168" cy="178" rx="24" ry="15" />
      </Lines>
      <Sparks x={232} y={52} />
      {at(312, 196, 1.15, <Chick />)}
    </svg>
  );
}

/** the face alone, for the theme's preview */
export function FriendFace({ friend, className }: { friend: Friend; className?: string }) {
  return (
    <svg className={className} viewBox="20 2 216 180" aria-hidden>
      {friend === "ebu" ? <EbuHead mouth="open" /> : <WariHead mouth="open" />}
    </svg>
  );
}
