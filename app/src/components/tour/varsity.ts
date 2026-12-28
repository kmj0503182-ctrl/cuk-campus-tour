// 학과 과잠 무늬. 학과에서 준 시안을 보고 다시 그렸어요.
// 등판은 (0, 0)이 가운데 위이고, 가로 -290~290, 세로 0~450 안에 그려요.
import type { VarsityId } from "../../lib/departments";
import {
  arcWord,
  at,
  circle,
  fill,
  helix,
  laurel,
  line,
  patch,
  ring,
  shape,
  stroke,
  word,
  type Ctx,
  type Thread,
} from "./varsity-draw";

export type Varsity = {
  base: string; // 몸판
  sleeve: string;
  rib: { bg: string; line: string; count: number; gap?: string }; // 시보리 바탕, 줄, 줄 수, 앞 여밈 부분 색
  inside: string; // 깃 사이로 보이는 안쪽
  seam: string; // 여밈선과 박음선
  button: { fill: string; line: string } | "zip";
  pocket: { kind: "welt" | "bar" | "line"; tilt: number; color: string };
  chest: (ctx: Ctx) => void; // (0, 0)이 글자 가운데 아래
  cord?: boolean; // 골덴 천
  back: (ctx: Ctx) => void;
};

const WHITE = "#FFFFFF";
const BLACK = "#121214";
const GOLD = "#D9AE4A";
const CREAM = "#FFF6DC";
const PINK_LINE = "#E5A3BD";

const bigC = (thread: Thread) => (ctx: Ctx) => patch(ctx, "C", 128, thread, 0.28, 0.04);
const catholic = (ctx: Ctx, thread: Thread) => arcWord(ctx, "CATHOLIC", 70, 300, 63, thread);
const univ = (ctx: Ctx, thread: Thread) => word(ctx, "UNIV.", 0, 190, 58, thread);
const hexagon = (r: number) =>
  `M${[0, 1, 2, 3, 4, 5].map((i) => `${(Math.sin((i * Math.PI) / 3) * r).toFixed(1)},${(-Math.cos((i * Math.PI) / 3) * r).toFixed(1)}`).join("L")}Z`;
const dots = (ctx: Ctx, list: [number, number][], r: number, color = WHITE) =>
  list.forEach(([x, y]) => circle(ctx, r, 0, color, x, y));

const whiteTrim = { fill: WHITE, line: "#C9C9CE" };
const plain = {
  base: BLACK,
  sleeve: "#FAFAFB",
  rib: { bg: BLACK, line: WHITE, count: 2 },
  inside: "#2A2A2E",
  seam: "#3A3A40",
  button: whiteTrim,
  pocket: { kind: "welt", tilt: 0.42, color: WHITE },
} satisfies Partial<Varsity>;

const SILVER = "#DCD6CC";
const PINK = "#F6CFDB";
const BIO = "DEPARTMENT OF MEDICAL AND BIOLOGICAL SCIENCES";

export const VARSITY: Record<VarsityId, Varsity> = {
  "special-edu": {
    ...plain,
    base: PINK,
    rib: { bg: PINK, line: WHITE, count: 2 },
    inside: "#1C1A1E",
    seam: "#DDB3C1",
    button: { fill: WHITE, line: "#DDB3C1" },
    pocket: { kind: "welt", tilt: 0.13, color: WHITE },
    chest: bigC({ fill: WHITE, line: PINK_LINE }),
    back: (ctx) => {
      arcWord(ctx, "SPECIAL", 96, 400, 86, { fill: WHITE, line: PINK_LINE });
      word(ctx, "EDU.", 0, 270, 84, { fill: WHITE, line: PINK_LINE });
      line(ctx, "script", "Catholic University of Korea", 0, 352, 520);
    },
  },

  // 의생명과학과: 나침반 테두리 안의 이중나선과 심전도
  medbio: {
    ...plain,
    base: "#242223",
    sleeve: "#242223",
    rib: { bg: "#17162E", line: "#33305E", count: 2, gap: "#242223" },
    inside: WHITE,
    seam: "#4A484A",
    button: { fill: "#242223", line: "#77747A" },
    pocket: { kind: "line", tilt: 0.42, color: "#77747A" },
    chest: (ctx) => {
      patch(ctx, "C", 124, { fill: "#242223", line: SILVER }, 0.27, 0.04);
    },
    back: (ctx) => {
      at(ctx, 0, 150, () => {
        circle(ctx, 132, 4, SILVER);
        circle(ctx, 122, 3, SILVER);
        ring(ctx, "sans", BIO, 139, 13.5, 0, SILVER);
        ring(ctx, "sans", BIO, 139, 13.5, 180, SILVER);
        for (const s of [1, -1])
          for (const a of [62, 90, 118]) {
            ctx.save();
            ctx.rotate((s * a * Math.PI) / 180);
            stroke(ctx, "M0,-118L0,-98", 3.5, SILVER);
            ctx.restore();
          }
        // 가운데가 부푼 이중나선
        for (const s of [1, -1])
          stroke(
            ctx,
            `M${30 * s},-119C${26 * s},-100 ${-60 * s},-70 ${-60 * s},0C${-60 * s},70 ${26 * s},100 ${30 * s},119`,
            5,
            SILVER,
          );
        stroke(ctx, "M-30,-112L30,-112M-38,-54L38,-54M-38,54L38,54M-30,112L30,112", 3.5, SILVER);
        stroke(ctx, "M-60,0L-30,0L-18,-30L0,34L18,-30L30,0L60,0", 5.5, SILVER);
      });
      line(ctx, "script", "Catholic University of Korea", 0, 338, 250);
      line(ctx, "script", "Dept. Medical and Biological Sciences", 0, 378, 340);
    },
  },

  // 정보통신전자공학부: I·C·E가 새겨진 정육면체
  ice: {
    ...plain,
    rib: { bg: WHITE, line: BLACK, count: 3 },
    inside: WHITE,
    pocket: { kind: "bar", tilt: 0.16, color: WHITE },
    chest: (ctx) =>
      at(ctx, 6, -34, () => word(ctx, "I.C.E", 0, 0, 54, { fill: WHITE, line: "#E3C88A" })),
    back: (ctx) => {
      const thread = { fill: CREAM, line: "#C9AC6C" };
      catholic(ctx, thread);
      univ(ctx, thread);
      at(ctx, 0, 296, () => shape(ctx, "iceCube", 0.76));
      line(ctx, "script", "Information Communication", 0, 404, 300);
      line(ctx, "script", "Electronic Engineering", 0, 440, 240);
    },
  },

  // 행정학과: 신전과 월계수
  public: {
    ...plain,
    base: "#E6E3D8",
    rib: { bg: GOLD, line: WHITE, count: 2 },
    inside: "#D8D6CF",
    seam: "#BDBBB3",
    button: "zip",
    pocket: { kind: "bar", tilt: 0.42, color: WHITE },
    chest: bigC({ fill: WHITE, line: GOLD }),
    back: (ctx) => {
      line(ctx, "serif", "PUBLIC", 0, 42, 210, GOLD, 1, 34);
      line(ctx, "serif", "ADMINISTRATION", 0, 78, 270, GOLD, 1, 14);
      at(ctx, 0, 210, () => {
        laurel(ctx, 172, 38, 122, 11, 15, GOLD, 3);
        fill(
          ctx,
          "M0,-114L112,-66L-112,-66ZM-98,-58H98V-46H-98ZM-106,74H106V88H-106ZM-118,92H118V108H-118Z",
          GOLD,
        );
        fill(ctx, "M0,-98L68,-72H-68Z", "#F6E7BC");
        for (let i = 0; i < 6; i++) {
          const x = -85 + i * 34;
          fill(
            ctx,
            `M${x - 13},-42H${x + 13}V-34H${x - 13}ZM${x - 9},-34H${x + 9}V66H${x - 9}ZM${x - 13},66H${x + 13}V74H${x - 13}Z`,
            GOLD,
          );
          stroke(ctx, `M${x - 3},-28V60M${x + 3},-28V60`, 1.6, "#F6E7BC");
        }
      });
      fill(ctx, "M-130,330H130V362H-130Z", GOLD);
    },
  },

  // 생명공학과: 이중나선을 도는 원자 궤도
  biotech: {
    ...plain,
    rib: { bg: BLACK, line: WHITE, count: 3, gap: BLACK },
    chest: bigC({ fill: WHITE, line: GOLD }),
    back: (ctx) => {
      at(ctx, 0, 160, () => {
        circle(ctx, 158, 5);
        circle(ctx, 116, 4);
        ring(ctx, "sans", "DEPARTMENT OF BIOTECHNOLOGY", 128, 26, 0);
        ring(ctx, "sans", "CATHOLIC UNIVERSITY OF KOREA", 129, 18, 180, WHITE, true);
        ctx.save();
        ctx.rotate(-0.42);
        helix(ctx, 104, 25, 3, 10, WHITE, 11);
        ctx.restore();
        for (const a of [-0.5, 0.5, Math.PI / 2 + 0.55]) {
          ctx.save();
          ctx.rotate(a);
          ctx.beginPath();
          ctx.ellipse(0, 0, 102, 44, 0, 0, Math.PI * 2);
          ctx.lineWidth = 4.5;
          ctx.strokeStyle = GOLD;
          ctx.stroke();
          ctx.restore();
        }
        dots(
          ctx,
          [
            [36, -62],
            [-66, 38],
            [74, 42],
          ],
          8,
          GOLD,
        );
      });
      line(ctx, "script", "Catholic university of Korea", 0, 372, 330);
      line(ctx, "script", "Since 2003", 0, 418, 130);
    },
  },

  // 경영학과: 날개 달린 B
  business: {
    ...plain,
    chest: bigC({ fill: WHITE, line: "#CDB67C" }),
    back: (ctx) => {
      catholic(ctx, { fill: WHITE });
      at(ctx, 0, 234, () => {
        ctx.scale(0.46, 0.46);
        ctx.translate(-340, -285);
        const feathers = [
          "M66,44C120,150 230,190 400,200C520,190 612,212 620,292C620,340 594,356 574,364C604,392 596,470 508,492L500,470C536,456 540,410 510,376L530,346C566,330 566,254 500,250C380,262 160,270 60,60Z",
          "M116,180C170,240 280,276 420,274L418,296C280,314 160,290 112,186Z",
          "M214,304C270,322 340,328 430,318L426,346C360,372 256,366 214,310Z",
          "M300,396C340,398 380,390 420,378L404,416C370,436 330,438 312,428Z",
          "M334,452C356,448 380,440 404,430L396,466C376,484 350,490 336,480Z",
          "M446,310L522,290L516,330C500,380 490,430 474,480L464,506L416,508C440,450 462,390 470,334L448,334Z",
        ];
        for (const d of feathers) fill(ctx, d, "#F0DFA8");
      });
      line(ctx, "serif", "THE CATHOLIC UNIVERSITY OF KOREA", 0, 376, 330, GOLD, 2);
      line(ctx, "serif", "BUSINESS ADMINISTRATION", 0, 406, 245, GOLD, 2);
    },
  },

  // 중국언어문화학과: 골덴 천에 붓글씨
  chinese: {
    ...plain,
    base: "#A0504F",
    sleeve: "#F1ECE2",
    rib: { bg: "#8E4444", line: "#F6EFE4", count: 2 },
    inside: "#1D1C22",
    seam: "#7C3B3B",
    button: { fill: "#F6EFE4", line: "#C9B9A8" },
    pocket: { kind: "bar", tilt: 0.3, color: "#F6EFE4" },
    chest: bigC({ fill: "#FBF6EE", line: "#E6D6C8" }),
    cord: true,
    back: (ctx) => {
      line(ctx, "hanja", "青年中文", 0, 122, 440, "#FBEFE6", 2, 12);
      line(ctx, "hanja", "加图立大", 0, 202, 230, "#FBEFE6", 2, 6);
      line(ctx, "hanja", "中国言语文化", 0, 270, 330, "#FBEFE6", 2, 4);
      line(ctx, "round", "The Catholic University of Korea", 0, 340, 490, "#E9BE62", 1);
    },
  },

  // 국제학부: 유엔 문장
  international: {
    ...plain,
    base: "#1B2B5A",
    rib: { bg: "#1B2B5A", line: WHITE, count: 2 },
    inside: "#A9A9AE",
    seam: "#101C40",
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      catholic(ctx, { fill: WHITE });
      univ(ctx, { fill: WHITE });
      at(ctx, 0, 312, () => {
        for (const r of [18, 36, 54, 72]) circle(ctx, r, 2.4);
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 4);
          stroke(ctx, "M0,-72L0,72", 2);
          ctx.restore();
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, 72, 0, Math.PI * 2);
        ctx.clip();
        shape(ctx, "landPolar", 0.72);
        ctx.restore();
        laurel(ctx, 90, 16, 122, 13, 12, WHITE, 2.4);
        stroke(ctx, "M-26,98Q0,84 26,98", 4);
      });
      line(ctx, "script", "Department of International Studies", 0, 440, 310);
    },
  },

  // 에너지환경공학과: 지구를 품은 전구
  energy: {
    ...plain,
    rib: { bg: BLACK, line: WHITE, count: 2, gap: BLACK },
    inside: "#B9B9BE",
    chest: bigC({ fill: WHITE, line: GOLD }),
    back: (ctx) => {
      at(ctx, 0, 168, () => {
        const bulb =
          "M0,-122C74,-122 122,-70 122,-8C122,52 78,70 60,122H-60C-78,70 -122,52 -122,-8C-122,-70 -74,-122 0,-122Z";
        fill(ctx, bulb, "#FBF3DC");
        ctx.save();
        ctx.clip(new Path2D(bulb));
        at(ctx, -4, 2, () => {
          ctx.rotate(-0.12);
          shape(ctx, "landAmericas", 1.16, BLACK);
        });
        stroke(
          ctx,
          "M-110,-60C-60,-100 30,-96 104,-54M84,-84C112,-20 104,50 56,104M-116,20C-96,70 -76,84 -50,112",
          3,
          "#E2C27A",
        );
        ctx.restore();
        stroke(ctx, bulb, 3.5, "#E2C27A");
        fill(ctx, "M-52,130H52V146H-26V156H46L43,172H-24V182H40L37,198H-36Z", GOLD);
        ring(
          ctx,
          "script",
          "DEPT. OF energy environmental engineering",
          137,
          31,
          2,
          WHITE,
          false,
          1,
          2,
        );
      });
      line(ctx, "script", "Catholic University of Korea", 0, 410, 270);
    },
  },

  // 철학과: 책과 월계수 인장
  philosophy: {
    ...plain,
    sleeve: BLACK,
    rib: { bg: BLACK, line: BLACK, count: 2 },
    inside: "#6B6B70",
    button: { fill: BLACK, line: "#8A8A92" },
    pocket: { kind: "line", tilt: 0.42, color: "#8A8A92" },
    chest: (ctx) => {
      at(ctx, 0, -14, () => {
        patch(ctx, "C", 112, { fill: BLACK, line: WHITE }, 0.27, 0.03);
      });
      line(ctx, "script", "episteme", 0, 26, 104);
    },
    back: (ctx) => {
      catholic(ctx, { fill: WHITE });
      at(ctx, 0, 284, () => {
        circle(ctx, 152, 3);
        circle(ctx, 146, 2);
        circle(ctx, 108, 2.4);
        ring(ctx, "serif", "CATHOLIC UNIVERSITY", 119, 25, 0, WHITE, false, 7);
        ring(ctx, "serif", "DEPARTMENT OF PHILOSOPHY", 119, 25, 180, WHITE, true, 5);
        dots(
          ctx,
          [
            [-126, -14],
            [126, -14],
          ],
          5,
        );
        laurel(ctx, 86, 26, 158, 13, 9.5);
        stroke(
          ctx,
          "M0,-34C-16,-44 -38,-42 -56,-36V32C-38,26 -16,26 0,36C16,26 38,26 56,32V-36C38,-42 16,-44 0,-34ZM0,-34V36M-61,-31V38C-40,32 -16,33 0,42C16,33 40,32 61,38V-31",
          2.6,
        );
        ["VIN", "OM", "VER"].forEach((t, i) =>
          line(ctx, "serif", t, -28, -14 + i * 18, t === "OM" ? 28 : 34, WHITE, 0),
        );
        ["CIT", "NIA", "ITAS"].forEach((t, i) =>
          line(ctx, "serif", t, 28, -14 + i * 18, t === "ITAS" ? 40 : 32, WHITE, 0),
        );
        line(ctx, "serif", "EST", 0, 68, 24, WHITE, 0);
        line(ctx, "serif", "1855", 0, 82, 27, WHITE, 0);
      });
    },
  },

  // 공간디자인·소비자학과: 머릿속의 도시
  space: {
    ...plain,
    rib: { bg: BLACK, line: WHITE, count: 2, gap: BLACK },
    inside: BLACK,
    pocket: { kind: "bar", tilt: 0.16, color: "#C9C9CE" },
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      at(ctx, 0, 160, () => {
        stroke(
          ctx,
          "M-92,-16C-100,-150 100,-150 92,-16M-90,10C-84,50 -36,62 -36,88V106L-106,138M90,10C84,50 36,62 36,88V106L106,138",
          4,
        );
        stroke(
          ctx,
          "M-120,0H112M-74,0V-32H-62V-66H-42V-88H-20V-58L0,-78L34,-44V0M-48,0V-32H-62M34,-32H48V-68H70V0",
          4,
          "#CDB04A",
        );
      });
      at(ctx, -110, 226, () =>
        ring(ctx, "serif", "SPATIAL DESIGN  &", 112, 34, 232, "#CDB04A", true, 22),
      );
      at(ctx, 134, 142, () =>
        ring(ctx, "serif", "CONSUMER STUDIES", 104, 34, 74, "#CDB04A", false, 18),
      );
      line(ctx, "round", "The Catholic University Of Korea", 0, 412, 420);
    },
  },

  // 인공지능학과: A와 I로 만든 새
  ai: {
    ...plain,
    base: "#07123A",
    rib: { bg: "#07123A", line: WHITE, count: 2 },
    seam: "#1E2B5C",
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      catholic(ctx, { fill: WHITE });
      at(ctx, 0, 254, () => shape(ctx, "dove", 1.08));
      line(ctx, "script", "The Catholic University of Korea", 0, 408, 370);
    },
  },

  // 바이오메디컬소프트웨어학과: 회로로 그린 두뇌
  bmsw: {
    ...plain,
    rib: { bg: BLACK, line: WHITE, count: 2, gap: BLACK },
    inside: BLACK,
    pocket: { kind: "welt", tilt: 0.13, color: WHITE },
    chest: bigC({ fill: WHITE, line: "#F0B9C6" }),
    back: (ctx) => {
      catholic(ctx, { fill: WHITE, line: "#F0B9C6" });
      at(ctx, 0, 252, () => {
        stroke(ctx, hexagon(122), 5);
        stroke(ctx, hexagon(108), 3.5);
        stroke(
          ctx,
          "M-46,-34C-58,-10 -46,-4 -58,14C-62,22 -70,26 -66,32L-56,36L-58,44L-54,50L-56,60C-54,72 -40,70 -26,66L20,44M2,86L-6,60M44,84L34,34M-14,-76L-46,-56V-34M62,-30V2L34,10L8,4M34,34L58,24",
          5,
        );
        dots(
          ctx,
          [
            [20, 44],
            [-14, -76],
            [62, -30],
            [8, 4],
            [2, 88],
            [-20, -8],
          ],
          6.5,
        );
        stroke(
          ctx,
          "M-42,-34C-50,-58 -28,-66 -22,-62C-14,-76 10,-76 16,-66C32,-72 48,-60 44,-50C56,-44 54,-26 42,-24M-42,-24C-44,-8 -28,-8 -20,-8H18C34,-6 44,-14 42,-24",
          5,
        );
        stroke(
          ctx,
          "M-38,-32H-28L-22,-44L-14,-20L-6,-46L2,-18L10,-42L17,-22L24,-38L30,-28H38",
          4.5,
          "#EE9A9F",
        );
      });
      line(ctx, "script", "Dept. of Biomedical", 0, 412, 230);
      line(ctx, "script", "Software Engineering", 0, 450, 260);
    },
  },

  // 아동학과
  child: {
    ...plain,
    base: "#F3E9D6",
    rib: { bg: WHITE, line: "#D290A5", count: 3, gap: "#F3E9D6" },
    inside: "#101012",
    seam: "#CFC8BA",
    button: { fill: WHITE, line: "#A9A39A" },
    pocket: { kind: "line", tilt: 0.16, color: "#A9A39A" },
    chest: bigC({ fill: WHITE, line: "#D08DA3" }),
    back: (ctx) => {
      const thread = { fill: WHITE, line: "#D08DA3" };
      catholic(ctx, thread);
      word(ctx, "UNIV.", 0, 222, 76, thread);
      line(ctx, "script", "Department of", 0, 318, 210, "#CC8299");
      line(ctx, "script", "Child & Family Studies", 0, 372, 350, "#CC8299");
    },
  },

  // 수학과: 원주율로 두른 π
  math: {
    ...plain,
    base: "#252324",
    sleeve: "#454547",
    rib: { bg: "#252324", line: WHITE, count: 2 },
    inside: WHITE,
    pocket: { kind: "bar", tilt: 0.42, color: WHITE },
    chest: bigC({ fill: WHITE, line: "#BDBDC2" }),
    back: (ctx) => {
      catholic(ctx, { fill: WHITE });
      at(ctx, 0, 244, () => {
        ring(ctx, "hand", "3.1415926535897932384626433", 88, 44, 0, WHITE, false, 2, 3);
        stroke(ctx, "M-52,-34C-44,-52 -30,-50 -16,-50H52", 11);
        stroke(ctx, "M-16,-48C-16,-4 -20,28 -36,50M20,-48C18,-4 18,28 26,44C30,52 38,52 44,46", 11);
      });
      line(ctx, "script", "The Catholic University of Korea", 0, 398, 370);
      line(ctx, "script", "Dept of mathematics", 0, 440, 220);
    },
  },

  // 프랑스어문화학과: 삼색기 빛깔 테두리
  french: {
    ...plain,
    base: "#191927",
    rib: { bg: "#191927", line: WHITE, count: 3, gap: "#191927" },
    inside: WHITE,
    seam: "#C9C9CE",
    pocket: { kind: "bar", tilt: 0.36, color: "#E6E6EA" },
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      arcWord(ctx, "FRANÇAIS", 78, 310, 64, (i) => ({
        fill: WHITE,
        line: [
          "#4A55C8",
          "#5A64C0",
          "#8086B8",
          undefined,
          undefined,
          "#B87078",
          "#C04A55",
          "#C83440",
        ][i],
      }));
      line(ctx, "script", "le Défi & la Jeunesse", 0, 246, 370);
      line(ctx, "script", "L'Université Catholique de Corée", 0, 352, 310);
      line(ctx, "script", "Département de la Langue et de la Culture Françaises", 0, 390, 470);
    },
  },

  // 물리학과: 파이(φ)로 시작하는 Physics
  physics: {
    ...plain,
    base: "#231F20",
    sleeve: "#231F20",
    rib: { bg: "#231F20", line: WHITE, count: 2, gap: "#231F20" },
    inside: WHITE,
    button: { fill: "#231F20", line: "#6A6668" },
    pocket: { kind: "bar", tilt: 0.42, color: WHITE },
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      catholic(ctx, { fill: WHITE });
      at(ctx, -34, 226, () =>
        stroke(ctx, "M-22,-68C-74,-52 -66,32 0,32C66,32 70,-66 22,-66C2,-66 0,-50 0,-30V86", 17),
      );
      line(ctx, "serif", "hysics", 64, 312, 150, WHITE, 0, 3);
      line(ctx, "script", "The Catholic University of Korea", 0, 382, 390);
      line(ctx, "script", "Physics of natural science", 0, 426, 300);
    },
  },

  // 국사학과: 붓과 연필, 책, 금빛 월계수
  history: {
    ...plain,
    base: "#22412F",
    rib: { bg: "#22412F", line: WHITE, count: 2 },
    inside: "#101012",
    seam: "#173022",
    pocket: { kind: "bar", tilt: 0.16, color: WHITE },
    chest: bigC({ fill: WHITE, line: "#E2C47A" }),
    back: (ctx) => {
      const thread = { fill: CREAM, line: "#D9B45C" };
      catholic(ctx, thread);
      univ(ctx, thread);
      at(ctx, 0, 344, () => {
        ring(ctx, "sans", "THE DEPARTMENT OF", 94, 18, 0, WHITE, false, 1, 3);
        ring(ctx, "sans", "KOREAN HISTORY", 73, 18, 0, WHITE, false, 1, 3);
        laurel(ctx, 112, 20, 104, 9, 15, "#E0AE48", 3);
        fill(ctx, "M-38,-46C-22,-50 -16,-38 -14,-28L32,20L24,28L-22,-20C-34,-20 -40,-32 -38,-46Z");
        stroke(ctx, "M38,-46L-26,22", 13);
        stroke(ctx, "M36,-44L-20,16", 7, "#22412F");
        fill(ctx, "M-20,12L-38,34L-14,20Z");
        ["進", "步"].forEach((t, i) => line(ctx, "hanjaKr", t, -66, 4 + i * 32, 29));
        ["國", "史"].forEach((t, i) => line(ctx, "hanjaKr", t, 66, 4 + i * 32, 29));
        stroke(
          ctx,
          "M0,46C-12,38 -26,38 -36,42V80C-26,76 -12,76 0,84C12,76 26,76 36,80V42C26,38 12,38 0,46ZM0,46V84M-27,52L-10,54M-27,62L-10,64M27,52L10,54M27,62L10,64",
          3.6,
        );
      });
    },
  },

  // 법학과: 눈을 가린 정의의 여신
  law: {
    ...plain,
    base: "#535355",
    rib: { bg: "#535355", line: WHITE, count: 2, gap: "#535355" },
    inside: WHITE,
    seam: "#3E3E40",
    pocket: { kind: "bar", tilt: 0.36, color: WHITE },
    chest: bigC({ fill: WHITE, line: "#1A1A1C" }),
    back: (ctx) => {
      ctx.save();
      ctx.scale(1.32, 1.32);
      at(ctx, -1172, -448, () => {
        stroke(
          ctx,
          "M1088,464L1096,468L1110,556L1099,558ZM1086,564L1124,554M1106,560L1110,580",
          3.4,
        );
        stroke(
          ctx,
          "M1119,480L1151,475L1153,490L1122,495ZM1119,480C1121,463 1149,459 1151,475M1153,476L1162,482M1122,495L1119,505L1125,508V513C1130,517 1138,516 1142,511M1153,490C1152,506 1156,517 1164,520C1174,522 1172,544 1177,562L1197,527L1222,524M1125,516L1110,523M1106,572C1084,574 1080,592 1108,586C1130,578 1150,571 1172,570",
          3.4,
        );
        circle(ctx, 6.5, 3.4, WHITE, 1158, 468);
        stroke(
          ctx,
          "M1194,546L1246,522M1197,545L1184,570H1212ZM1242,524L1226,554H1255ZM1184,571C1188,581 1208,581 1212,571M1226,555C1230,565 1251,565 1255,555",
          2.8,
        );
      });
      ctx.restore();
      line(ctx, "tall", "DEPT. OF LAW", 0, 254, 330, WHITE, 2, 3);
      line(
        ctx,
        "tall",
        "A PERSON WHO IS SLEEPING ON RIGHTS CANNOT BE PROTECTED",
        0,
        280,
        420,
        WHITE,
        1,
        3,
      );
      line(ctx, "sans", "CATHOLIC UNIV", 0, 446, 170, WHITE, 2, 4);
    },
  },

  // 바이오메디컬화학공학과: 육각형과 시험관, 알약이 달린 이중나선
  bmce: {
    ...plain,
    rib: { bg: BLACK, line: WHITE, count: 2, gap: BLACK },
    chest: bigC({ fill: WHITE, line: GOLD }),
    back: (ctx) => {
      catholic(ctx, { fill: CREAM, line: GOLD });
      at(ctx, 0, 258, () => {
        stroke(ctx, hexagon(118), 4.5, GOLD);
        fill(ctx, "M80,-84H128V72H80ZM-126,28H-84V104H-126Z", BLACK);
        at(ctx, 102, 4, () => helix(ctx, 62, 15, 3, 4, GOLD, 13));
        for (const s of [1, -1])
          at(ctx, 102 + s * 17, -76, () => {
            ctx.rotate(s * 0.85);
            stroke(ctx, "M-9,-14A9,9 0 0 1 9,-14V14A9,9 0 0 1 -9,14ZM-9,0H9", 4, GOLD);
          });
        dots(
          ctx,
          [
            [128, -34],
            [136, -18],
            [78, 40],
          ],
          5,
          GOLD,
        );
        stroke(ctx, "M128,-34L136,-18", 2.5, GOLD);
        stroke(
          ctx,
          "M-122,32H-84M-117,32V88A14,14 0 0 0 -89,88V32M-117,58H-102M-117,70H-89",
          4.5,
          GOLD,
        );
        line(ctx, "black", "BMCE", -6, 22, 178, "#E9CE86", 6);
        line(ctx, "black", "BMCE", -6, 22, 178, WHITE, 0);
      });
      line(ctx, "round", "Dept. of Bio Medical Chemical Engineering", 0, 416, 360, GOLD, 1);
    },
  },

  // 화학과: 벤젠 고리
  chemistry: {
    ...plain,
    inside: "#8A8A90",
    pocket: { kind: "welt", tilt: 0.2, color: WHITE },
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      catholic(ctx, { fill: WHITE });
      at(ctx, 0, 254, () => {
        stroke(ctx, hexagon(112), 4);
        circle(ctx, 60, 4);
        line(ctx, "brush", "CHEMISTRY", 0, 18, 246, "#E0A33C", 0, 2);
      });
      line(ctx, "brush", "DEPARTMENT OF CHEMISTRY", 0, 402, 270, WHITE, 1, 2);
      line(ctx, "brush", "THE CATHOLIC UNIVERSITY OF KOREA", 0, 430, 270, WHITE, 1, 2);
    },
  },
};

// 몸판을 한 바퀴 펼친 그림: 양 끝이 앞 중심, 가운데가 등. 위가 어깨, 아래가 밑단.
export function drawVarsity(ctx: Ctx, v: Varsity, W: number, H: number) {
  ctx.fillStyle = v.base;
  ctx.fillRect(0, 0, W, H);
  if (v.cord) {
    ctx.fillStyle = "rgba(60, 10, 14, 0.16)";
    for (let x = 0; x < W; x += 9) ctx.fillRect(x, 0, 3, H);
  }
  // 밑단 시보리. 앞 여밈 둘레는 줄 없이 단추만
  const { bg, line: stripe, count, gap } = v.rib;
  ctx.fillStyle = bg;
  ctx.fillRect(0, H * 0.855, W, H * 0.145);
  ctx.fillStyle = stripe;
  const ys = count === 3 ? [0.87, 0.897, 0.924] : [0.877, 0.913];
  for (const y of ys) ctx.fillRect(0, H * y, W, H * (count === 3 ? 0.013 : 0.017));
  ctx.fillStyle = gap ?? bg;
  ctx.fillRect(0, H * 0.855, 84, H * 0.145);
  ctx.fillRect(W - 84, H * 0.855, 84, H * 0.145);
  ctx.fillStyle = v.seam;
  ctx.fillRect(0, H * 0.855, W, 3);
  // 여밈선과 단추(또는 지퍼). 단추는 선에서 조금 왼쪽 가슴 쪽으로 달려 있어요
  ctx.fillRect(0, 0, 3, H);
  ctx.fillRect(W - 3, 0, 3, H);
  if (v.button === "zip") {
    ctx.fillStyle = "#A8A69E";
    for (let y = H * 0.2; y < H * 0.95; y += 9) {
      ctx.fillRect(0, y, 8, 5);
      ctx.fillRect(W - 8, y + 4, 8, 5);
    }
  } else {
    for (const y of [0.24, 0.38, 0.52, 0.66, 0.8, 0.884, 0.925]) {
      circle(ctx, y > 0.85 ? 12 : 16, 0, v.button.fill, 30, H * y);
      circle(ctx, y > 0.85 ? 12 : 16, 4, v.button.line, 30, H * y);
    }
  }
  // 깃 아래로 비치는 몸판을 깃과 같은 색으로 칠해서 이음새를 매끈하게
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let x = 0; x <= W; x += 16)
    ctx.lineTo(x, H * (0.138 + 0.066 * Math.max(0, Math.cos((x / W) * Math.PI * 2)) ** 3));
  ctx.lineTo(W, 0);
  ctx.fill();
  // 깃 사이로 보이는 안쪽: 앞 중심에서 V자
  ctx.fillStyle = v.inside;
  ctx.fillRect(0, 0, W, H * 0.05);
  for (const [x, s] of [
    [0, 1],
    [W, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 230 * s, 0);
    ctx.lineTo(x + 190 * s, H * 0.05);
    ctx.lineTo(x, H * 0.2);
    ctx.fill();
  }
  at(ctx, 218, H * 0.5, () => v.chest(ctx));
  // 주머니: 아래로 갈수록 바깥으로 벌어져요
  const { kind, tilt, color } = v.pocket;
  for (const [x, s] of [
    [262, 1],
    [W - 262, -1],
  ])
    at(ctx, x, H * 0.7, () => {
      ctx.rotate(-tilt * s);
      if (kind === "line") {
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = color;
        ctx.strokeRect(-12, -80, 24, 160);
        return;
      }
      const w = kind === "welt" ? 14 : 11;
      ctx.fillStyle = v.seam;
      ctx.fillRect(-w - 3, -89, 2 * w + 6, 178);
      ctx.fillStyle = color;
      ctx.fillRect(-w, -86, 2 * w, 172);
      if (kind !== "welt") return;
      ctx.fillStyle = v.seam;
      ctx.fillRect(-1.5, -86, 3, 172);
    });
  at(ctx, W / 2, H * 0.29, () => v.back(ctx));
}
