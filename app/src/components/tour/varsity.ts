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
  button: { fill: string; line: string };
  pocket: { kind: "welt" | "bar" | "line"; tilt: number; color: string };
  chest: (ctx: Ctx) => void; // (0, 0)이 글자 가운데 아래
  cord?: string; // 골덴 천의 골 색
  back: (ctx: Ctx) => void;
};

const WHITE = "#FFFFFF";
const BLACK = "#121214";
const GOLD = "#D9AE4A";
const CREAM = "#FFF6DC";
const PINK_LINE = "#E5A3BD";

const bigC = (thread: Thread) => (ctx: Ctx) =>
  patch(ctx, "C", 128, { edge: 0.04, ...thread }, 0.28);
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
const DEEP = "#0B0A32";
const LILAC = "#A9A8CB";
const TAN = "#CDB088";
const NAVY = "#0B0B3B";
const PINK = "#F6CFDB";
const BURGUNDY = "#8E1B26";
const THREAD = "#E4E4E8"; // 은빛 실
const BRASS = "#C2A35A";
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
      patch(ctx, "C", 124, { fill: "#242223", line: SILVER, edge: 0.04 }, 0.27);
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
    rib: { bg: WHITE, line: GOLD, count: 2 },
    inside: "#A9A9AE",
    seam: "#BDBBB3",
    pocket: { kind: "bar", tilt: 0.42, color: WHITE },
    chest: bigC({ fill: WHITE, line: GOLD }),
    back: (ctx) => {
      line(ctx, "serif", "PUBLIC", 0, 40, 200, GOLD, 0, 42);
      line(ctx, "serif", "ADMINISTRATION", 0, 76, 258, GOLD, 0, 8);
      at(ctx, 0, 206, () => {
        laurel(ctx, 146, 36, 130, 12, 13, GOLD, 2);
        // 금색 테두리에 크림색을 채운 신전
        const parts = [
          "M0,-116L106,-70H-106Z",
          "M-96,-70H96V-54H-96Z",
          "M-92,64H92V82H-92Z",
          "M-112,82H112V106H-112Z",
        ];
        for (const x of [-72, -24, 24, 72])
          parts.push(
            `M${x - 15},-54H${x + 15}V-42H${x - 15}Z`,
            `M${x - 11},-42H${x + 11}V64H${x - 11}Z`,
          );
        for (const d of parts) {
          fill(ctx, d, "#FFF0C4");
          stroke(ctx, d, 6, GOLD);
        }
        stroke(ctx, "M-62,-80H34M50,-80H56", 5, GOLD);
      });
      stroke(ctx, "M-124,338H124M-124,370H124", 3, GOLD);
      line(ctx, "serif", "CATHOLIC UNIV OF KOREA", 0, 362, 250, GOLD, 1, 4);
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
    chest: bigC({ fill: WHITE, line: GOLD }),
    back: (ctx) => {
      catholic(ctx, { fill: "#FFFDF4", line: GOLD });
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
        for (const d of feathers) {
          stroke(ctx, d, 16, GOLD);
          fill(ctx, d, "#FFF8E0");
        }
      });
      line(ctx, "serif", "THE CATHOLIC UNIVERSITY OF KOREA", 0, 378, 400, GOLD, 1);
      line(ctx, "serif", "BUSINESS ADMINISTRATION", 0, 412, 290, GOLD, 1);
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
    cord: "rgba(60, 10, 14, 0.16)",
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
        patch(ctx, "C", 112, { fill: BLACK, line: WHITE, edge: 0.03 }, 0.27);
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

  // 일어일본문화학과: 후지산과 초승달, 벚꽃 가지
  japanese: {
    ...plain,
    base: "#0D1533",
    rib: { bg: "#22262B", line: WHITE, count: 2, gap: "#0D1533" },
    inside: "#5A5450",
    seam: "#232D55",
    pocket: { kind: "bar", tilt: 0.12, color: WHITE },
    chest: bigC({ fill: WHITE, line: TAN, edge: 0.07 }),
    back: (ctx) => {
      word(ctx, "CATHOLIC", 0, 66, 53, { fill: "#FFFDF6", line: TAN, edge: 0.1 });
      word(ctx, "UNIV.", 0, 152, 51, { fill: "#FFFDF6", line: TAN, edge: 0.1 });
      at(ctx, 6, 274, () => {
        shape(ctx, "blossomEdge", 1.62, TAN);
        shape(ctx, "blossomMid", 1.62, "#EBDABD");
        shape(ctx, "blossom", 1.62, "#FFFDF6");
        // 활짝 핀 꽃 네 송이는 꽃잎과 꽃술까지
        for (const [x, y, size, turn] of [
          [100, -36, 31, 0.3],
          [6, 59, 32, 0.1],
          [128, -9, 33, 0.7],
          [41, 63, 35, 0.5],
        ])
          at(ctx, x, y, () => {
            ctx.rotate(turn);
            for (let i = 0; i < 5; i++) {
              ctx.rotate((Math.PI * 2) / 5);
              const petal = `M0,0C${-size * 0.75},${-size * 0.45} ${-size * 0.55},${-size * 1.1} ${-size * 0.12},${-size}L0,${-size * 0.88}L${size * 0.12},${-size}C${size * 0.55},${-size * 1.1} ${size * 0.75},${-size * 0.45} 0,0Z`;
              fill(ctx, petal, "#FFFDF6");
              stroke(ctx, petal, 2.6, TAN);
            }
            circle(ctx, size * 0.34, 0, "#E6D2B0");
            for (let i = 0; i < 10; i++) {
              ctx.rotate(Math.PI / 5);
              stroke(ctx, `M0,${-size * 0.12}V${-size * (i % 2 ? 0.5 : 0.4)}`, 1.4, "#B8976A");
            }
          });
      });
      line(ctx, "hanjaKr", "日本語日本文化学科", 0, 422, 330, TAN, 2, 14);
    },
  },

  // 자유전공학부: 나침반과 월계수
  liberal: {
    ...plain,
    base: "#F7F7F8",
    sleeve: NAVY,
    rib: { bg: "#FCFCFD", line: NAVY, count: 2 },
    inside: BLACK,
    seam: "#C6C8CE",
    pocket: { kind: "welt", tilt: 0.1, color: NAVY },
    chest: (ctx) => {
      patch(ctx, "C", 128, { fill: WHITE, line: GOLD, edge: 0.09 }, 0.28);
      patch(ctx, "C", 128, { fill: BLACK, line: WHITE, edge: 0.05 }, 0.27);
    },
    back: (ctx) => {
      catholic(ctx, { fill: BLACK, line: GOLD, edge: 0.03 });
      at(ctx, 0, 112, () => {
        ctx.scale(0.78, 0.78);
        fill(
          ctx,
          "M-32,-22Q0,-31 32,-22Q36,-20 36,-15V15Q36,20 32,22Q0,31 -32,22Q-36,20 -36,15V-15Q-36,-20 -32,-22Z",
          NAVY,
        );
        shape(ctx, "crest", 0.32);
      });
      at(ctx, 0, 268, () => {
        ctx.scale(0.9, 0.9);
        // 갈매기 모양 잎이 이어진 테두리
        for (const s of [1, -1])
          for (let i = 0; i < 21; i++) {
            ctx.save();
            ctx.scale(s, 1);
            ctx.rotate(((26 + i * 7.2) * Math.PI) / 180);
            if (i) ctx.rotate(-Math.PI / 2);
            if (i) ctx.translate(148, 0);
            else ctx.translate(0, -148);
            if (i === 0) fill(ctx, "M-16,0Q0,-12 18,0Q0,12 -16,0Z", NAVY);
            else fill(ctx, "M-1.5,8L-12,-1V-10L-1.5,-1ZM1.5,8L12,-1V-10L1.5,-1Z", NAVY);
            ctx.restore();
          }
        fill(ctx, "M0,136L7,148L0,160L-7,148Z", NAVY);
        ring(ctx, "serif", "THE CATHOLIC UNIVERSITY OF KOREA", 111, 18, 0, GOLD, false, 0);
        ring(ctx, "serif", "DEPARTMENT OF LIBERAL STUDIES", 111, 18, 180, GOLD, true, 0);
        dots(
          ctx,
          [
            [-117, 2],
            [117, 2],
          ],
          2.5,
          GOLD,
        );
        for (const [r, w] of [
          [76, 2.4],
          [68, 1.6],
          [54, 1.8],
        ])
          circle(ctx, r, w, NAVY);
        for (let i = 0; i < 16; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 8);
          if (i % 4 === 2) circle(ctx, 2.4, 0, NAVY, 0, -61);
          else if (i % 4) stroke(ctx, "M0,-55V-67", 1.6, NAVY);
          if (i % 4)
            stroke(ctx, i % 4 === 2 ? "M0,-14V-44" : "M0,-34V-42", i % 4 === 2 ? 1.8 : 3.4, NAVY);
          ctx.restore();
        }
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 2);
          fill(ctx, "M0,-82L8,-8L0,0L-8,-8Z", "#F7F7F8");
          stroke(ctx, "M0,-82L8,-8L0,0Z", 1.6, NAVY);
          fill(ctx, "M0,-82V0L-8,-8Z", NAVY);
          ctx.restore();
        }
        circle(ctx, 9, 0, NAVY);
        circle(ctx, 5, 2, WHITE);
        for (const [t, x, y] of [
          ["N", 0, -85],
          ["S", 0, 99],
          ["W", -93, 7],
          ["E", 91, 7],
        ] as const)
          line(ctx, "sans", t, x, y, t === "W" ? 17 : 11.5, NAVY, 3);
      });
      line(ctx, "script", "Department of Liberal Studies", 0, 446, 380, NAVY);
    },
  },

  // 영어영문학부: E와, 깃펜이 꽂힌 L
  english: {
    ...plain,
    sleeve: BLACK,
    seam: "#77777F",
    pocket: { kind: "line", tilt: 0.12, color: "#E8E8EC" },
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      catholic(ctx, { fill: WHITE });
      at(ctx, 0, 224, () => shape(ctx, "quillEL", 1.24));
      line(ctx, "soft", "English", 0, 384, 108, WHITE, 1.5);
      line(ctx, "soft", "Language & Literature", 0, 434, 320, WHITE, 1.5);
    },
  },

  // 심리학과: 불가능한 삼각형과 프사이(Ψ)
  psychology: {
    ...plain,
    base: "#232125",
    sleeve: "#232125",
    rib: { bg: "#232125", line: WHITE, count: 2 },
    inside: WHITE,
    button: { fill: "#232125", line: "#5C595F" },
    pocket: { kind: "line", tilt: 0.32, color: "#4E4B50" },
    chest: (ctx) => {
      patch(ctx, "C", 124, { fill: WHITE, line: WHITE, edge: 0.085 }, 0.28);
      patch(ctx, "C", 124, { fill: WHITE, line: "#232125", edge: 0.055 }, 0.25);
    },
    back: (ctx) => {
      catholic(ctx, { fill: WHITE, line: "#8D8A90", edge: 0.03 });
      word(ctx, "UNIVERSITY OF KOREA", 0, 146, 14, { fill: WHITE });
      at(ctx, 0, 272, () => {
        ctx.scale(0.5, 0.5);
        ctx.translate(-440, -630);
        // 삼각형 틀
        stroke(
          ctx,
          "M410,424H472L654,770L624,836H262L230,770ZM410,424L446,492M262,836L446,492M446,492L556,698H392M230,770L262,836M654,770H352L446,592L500,698",
          7,
        );
        // 프사이: 바탕색으로 덮고 외곽선만
        const psi =
          "M282,466C310,458 334,462 346,488C362,524 350,590 378,632C392,652 408,656 422,656L428,490C428,474 412,470 384,466H470C500,470 502,532 456,538L462,656C492,652 516,634 532,598C548,560 532,500 556,474C570,460 588,460 600,464C598,476 588,478 582,486C566,512 584,570 566,612C546,654 506,672 462,674C454,700 436,694 440,714C446,742 462,752 466,782C478,792 492,794 500,798C480,808 412,810 388,798C404,790 424,790 440,782C436,744 420,720 426,674C376,670 332,650 316,606C300,564 318,504 296,480Z";
        fill(ctx, psi, "#232125");
        stroke(ctx, psi, 6);
        stroke(ctx, "M442,472V656M456,486C482,488 480,520 456,522Z", 5);
      });
      line(ctx, "script", "Department of Psychology since 1978", 0, 420, 390);
    },
  },

  // 회계학과: 장부를 쓰는 수도사 (골덴 천)
  accounting: {
    ...plain,
    base: "#506C90",
    sleeve: "#ECECEE",
    rib: { bg: "#48607F", line: WHITE, count: 2 },
    inside: BLACK,
    seam: "#2C3C54",
    pocket: { kind: "welt", tilt: 0.16, color: "#F4F4F5" },
    chest: bigC({ fill: WHITE, line: "#D5DBE4", edge: 0.03 }),
    cord: "rgba(18, 32, 58, 0.2)",
    back: (ctx) => {
      catholic(ctx, { fill: WHITE });
      at(ctx, 0, 236, () => {
        ctx.scale(0.46, 0.46);
        ctx.translate(-445, -530);
        const pen = (d: string, w = 5) => stroke(ctx, d, w, "#F3F6FA");
        // 두건과 얼굴
        pen(
          "M446,398C408,404 396,350 402,300C406,250 430,218 464,218C504,218 524,250 528,300C532,370 548,392 580,412C612,432 630,452 638,472C540,506 400,506 312,474C330,430 372,400 414,386L446,400C420,388 398,350 402,300",
        );
        pen(
          "M412,300C414,266 436,254 462,254C490,256 502,280 500,312C498,352 482,380 460,380C432,380 410,346 412,300ZM456,222L452,254M472,412C464,440 466,470 468,498",
        );
        pen(
          "M422,292Q432,286 442,292M460,292Q470,280 480,288M456,296L450,324H458M442,346Q452,350 462,345",
          4,
        );
        // 옷 주름
        pen(
          "M312,474C300,510 286,530 268,556M636,474C644,520 662,560 690,600C704,640 716,670 724,700M358,494C366,560 368,610 362,690M560,496C552,560 544,600 540,650",
        );
        pen(
          "M378,500C392,550 404,600 410,644M396,500C416,550 428,600 434,644M534,500C520,550 508,600 500,644M514,502C500,550 488,600 478,644M494,502C480,540 466,560 456,590M376,644H536M380,660H530M384,644L372,690M536,644L520,690M420,660L416,690M450,660V690M480,660L486,690",
          3.6,
        );
        // 왼쪽 소매와 깃펜 쥔 손
        pen(
          "M268,556C230,560 196,600 200,632C206,650 222,660 232,650C262,640 282,610 274,590M222,650C224,670 232,684 244,694M268,556C300,546 330,560 350,590C368,620 366,660 340,692M284,560L330,580M290,546L336,570M300,620Q292,650 300,680M318,616Q316,650 316,684M336,616Q338,650 330,680",
          4.2,
        );
        pen("M302,478C280,520 262,560 240,596L176,722M314,480C296,530 270,580 246,612L176,722", 4);
        // 오른쪽 소매와 손
        pen(
          "M690,600C650,560 610,560 586,590C566,620 550,650 526,684M692,632C650,590 610,600 580,630M694,650C660,620 620,620 592,644M556,692C580,660 620,644 650,660C672,680 668,706 640,722C612,720 584,712 556,700ZM612,672L640,700M630,664L656,690M596,684L622,712",
          4.2,
        );
        // 책상 양쪽의 책
        pen(
          "M206,574C160,560 130,570 60,608C30,620 34,650 60,664C90,680 120,690 140,700M60,608L170,566M66,616L190,572M60,612C110,620 130,650 156,694M98,612C130,630 150,660 170,692M206,574L196,600",
        );
        pen(
          "M690,574C730,560 760,570 828,606C860,620 856,646 830,662C790,690 750,680 766,724M828,606L716,566M822,616L696,574M828,612C780,620 760,660 736,700M790,616C760,636 746,670 726,696",
        );
        // 석판과 장부
        pen(
          "M108,698H364L356,740H82ZM82,740V754H356V740M364,698V712L356,754M138,708H340L332,732H116ZM150,724C190,706 260,706 300,722M170,730C220,716 270,718 310,728",
        );
        pen(
          "M412,712L556,692M640,708L738,730L488,744L412,712V722L488,756L738,742V730M560,698L700,726",
        );
        pen("M218,756C270,800 360,824 450,824C560,822 640,800 690,756");
        ctx.save();
        ctx.translate(545, 806);
        ctx.rotate(-0.12);
        line(ctx, "copper", "Accounting", 0, 0, 262, "#F3F6FA", 3);
        ctx.restore();
      });
      line(ctx, "copper", "The Department of Accounting", 0, 410, 400, WHITE, 1.6);
      line(ctx, "copper", "Since 1980", 0, 448, 140, WHITE, 1.6);
    },
  },

  // 데이터사이언스학과: 회로와 물결 위의 D와 S
  data: {
    ...plain,
    inside: "#A9A9AE",
    pocket: { kind: "bar", tilt: 0.45, color: WHITE },
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      at(ctx, 0, 170, () => {
        ctx.scale(0.56, 0.56);
        ctx.translate(-450, -322);
        for (const [x, y, end] of [
          [226, 158, 468],
          [306, 74, 186],
          [406, 54, 166],
          [498, 100, 166],
          [622, 206, 384],
          [688, 166, 458],
        ]) {
          circle(ctx, 17, 9, WHITE, x, y);
          stroke(ctx, `M${x},${y + 20}V${end}`, 11);
        }
        circle(ctx, 16, 9, WHITE, 281, 272);
        dots(
          ctx,
          [
            [568, 92],
            [306, 218],
            [194, 330],
            [258, 366],
            [622, 426],
          ],
          11,
        );
        ctx.lineCap = "butt";
        fill(
          ctx,
          "M322,164H496C552,164 586,200 586,250V292H532V260C532,232 516,216 490,216H376V496H500C534,490 548,470 548,446C546,414 524,392 490,390C440,386 402,350 402,300V242H456V290C456,320 476,336 506,340C564,346 602,390 602,446C602,466 598,480 592,490C560,486 530,496 500,510C440,540 380,556 322,550Z",
        );
        fill(
          ctx,
          "M302,422C268,470 276,520 330,550C400,576 460,550 520,514C590,476 660,486 698,552C660,512 600,514 548,552C490,592 440,618 380,618C290,614 240,560 246,500C250,460 270,434 302,422Z",
        );
        fill(ctx, "M534,578C580,530 650,524 696,576C640,556 590,558 534,578Z");
      });
      line(ctx, "script", "Department of Data Science", 0, 376, 370);
      line(ctx, "script", "The Catholic University of Korea", 0, 418, 440);
    },
  },

  // 세무회계금융학과: 동전 더미와 떠오르는 해, 깃펜
  tax: {
    ...plain,
    sleeve: BLACK,
    rib: { bg: WHITE, line: BLACK, count: 2, gap: BLACK },
    inside: "#B4B4B8",
    seam: "#3E3E44",
    button: { fill: BLACK, line: "#77777F" },
    pocket: { kind: "line", tilt: 0.45, color: "#6A6A72" },
    chest: (ctx) => patch(ctx, "C", 128, { fill: BLACK, line: GOLD, edge: 0.03 }, 0.27),
    back: (ctx) => {
      catholic(ctx, { fill: BLACK, line: GOLD, edge: 0.04 });
      univ(ctx, { fill: BLACK, line: GOLD, edge: 0.04 });
      at(ctx, 0, 322, () => {
        ctx.scale(0.27, 0.27);
        ctx.translate(-475, -535);
        const oval = (rx: number, ry: number) =>
          `M${475 - rx},535A${rx},${ry} 0 1 1 ${475 + rx},535A${rx},${ry} 0 1 1 ${475 - rx},535Z`;
        fill(ctx, oval(412, 468), GOLD);
        fill(ctx, oval(398, 454), BLACK);
        ctx.save();
        ctx.clip(new Path2D(oval(336, 388)));
        // 해, 왼쪽의 빛, 오른쪽의 물결
        circle(ctx, 210, 0, GOLD, 425, 350);
        fill(
          ctx,
          "M100,250L330,470L470,560L460,610C360,620 310,690 320,780C330,850 370,900 420,940H100Z",
          GOLD,
        );
        stroke(
          ctx,
          "M620,285C680,265 720,270 760,290M635,405C710,400 770,450 800,540M600,510C690,510 750,580 770,700M640,190C740,260 790,400 800,520",
          11,
          GOLD,
        );
        // 동전 더미
        for (const [x, top, n] of [
          [195, 610, 8],
          [298, 470, 13],
        ])
          for (let i = 0; i < n; i++) {
            const y = top + i * 28;
            fill(
              ctx,
              `M${x - 56},${y}C${x - 30},${y - 14} ${x + 30},${y - 14} ${x + 56},${y}V${y + 15}C${x + 30},${y + 27} ${x - 30},${y + 27} ${x - 56},${y + 15}Z`,
              BLACK,
            );
            if (i)
              stroke(
                ctx,
                `M${x - 56},${y}C${x - 30},${y + 12} ${x + 30},${y + 12} ${x + 56},${y}`,
                7,
                GOLD,
              );
          }
        // 큰 동전
        fill(ctx, "M440,612C530,620 580,710 578,790C574,870 530,920 470,930L400,920Z", BLACK);
        stroke(ctx, "M440,612C530,620 580,710 578,790C574,870 530,920 470,930", 11, GOLD);
        ctx.beginPath();
        ctx.ellipse(430, 765, 116, 152, -0.12, 0, Math.PI * 2);
        ctx.fillStyle = BLACK;
        ctx.fill();
        stroke(ctx, "M480,595C560,610 640,680 690,740C690,790 670,840 630,880", 11, GOLD);
        ctx.restore();
        stroke(ctx, oval(336, 388), 9, GOLD);
        ctx.save();
        ctx.scale(1, 1.135);
        ctx.translate(475, 535 / 1.135);
        ring(ctx, "sans", "DEPT. TAX, ACCOUNTING AND FINANCE", 350, 44, 42, GOLD, false, 6, 3);
        ring(ctx, "sans", "THE CATHOLIC UNIVERSITY OF KOREA", 350, 44, 212, GOLD, true, 6, 3);
        ctx.restore();
        // 깃펜
        const quill =
          "M116,122C100,180 120,260 180,340C230,410 290,470 360,470C380,474 400,470 412,474C400,490 396,500 400,520C420,536 450,530 476,536C470,560 466,570 480,590C560,600 650,660 724,800L720,990C708,960 712,900 724,800C690,690 640,600 580,520C480,390 340,250 116,122Z";
        fill(ctx, quill, BLACK);
        stroke(ctx, quill, 12, GOLD);
      });
    },
  },

  // 사회복지학과: 월계수 안에서 맞잡은 손
  social: {
    ...plain,
    base: "#1A2140",
    rib: { bg: "#1A2140", line: WHITE, count: 3 },
    seam: "#39426A",
    pocket: { kind: "welt", tilt: 0.42, color: WHITE },
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      arcWord(ctx, "SOCIAL WELFARE", 56, 262, 34, { fill: WHITE });
      at(ctx, 0, 222, () => {
        circle(ctx, 132, 4);
        circle(ctx, 119, 3.4);
        laurel(ctx, 86, 22, 140, 8, 17);
        stroke(ctx, "M-20,89H20", 3);
        ctx.scale(0.4, 0.4);
        ctx.translate(-442, -540);
        stroke(
          ctx,
          "M524,428H444C400,412 336,428 322,490C314,530 322,556 334,570L352,556M388,632C410,650 440,660 478,652L552,600V560L572,498M412,430L384,472C382,502 410,506 426,488H450L548,572M462,540L520,600M440,558L498,622M420,578L474,638",
          12,
        );
        for (let i = 0; i < 3; i++)
          stroke(
            ctx,
            `M${338 + i * 28},${574 + i * 27}L${366 + i * 28},${540 + i * 27}Q${384 + i * 28},${540 + i * 27} ${384 + i * 28},${560 + i * 27}L${360 + i * 28},${596 + i * 27}Q${340 + i * 28},${596 + i * 27} ${338 + i * 28},${574 + i * 27}Z`,
            10,
          );
      });
      line(ctx, "copper", "The catholic university of korea", 0, 412, 350, WHITE, 2.4);
    },
  },

  // 의류학과: 실을 잣는 세 여신과 미로 글자
  clothing: {
    ...plain,
    base: DEEP,
    rib: { bg: DEEP, line: "#C6C7CF", count: 1 },
    inside: "#3A3A3E",
    seam: "#2C2C5E",
    pocket: { kind: "welt", tilt: 0.46, color: WHITE },
    chest: bigC({ fill: WHITE, line: "#B9BACD", edge: 0.035 }),
    back: (ctx) => {
      arcWord(ctx, "CATHOLIC", 66, 420, 62, { fill: WHITE, line: "#B9BACD", edge: 0.03 });
      at(ctx, 0, 226, () => {
        ctx.scale(0.3, 0.3);
        ctx.translate(-728, -808);
        const pen = (d: string, w = 7) => stroke(ctx, d, w, LILAC);
        pen("M150,460L728,360L1305,460V1155L728,1255L150,1155ZM150,540H1305M150,1070H1305", 13);
        // 위아래 띠의 미로 글자: 칸 모양에 맞춰 기울여요
        const maze: Record<string, string> = {
          C: "1,0 0,0 0,1 1,1",
          L: "0,0 0,1 1,1",
          O: "0,0 1,0 1,1 0,1 0,0",
          T: "0,0 1,0|.5,0 .5,1",
          H: "0,0 0,1|1,0 1,1|0,.5 1,.5",
          I: "0,0 1,0|.5,0 .5,1|0,1 1,1",
          N: "0,1 0,0 1,0 1,1",
          G: "1,0 0,0 0,1 1,1 1,.55 .5,.55",
          E: "1,0 0,0 0,1 1,1|0,.5 1,.5",
          X: "0,0 1,1|1,0 0,1",
          S: "1,0 0,0 0,.5 1,.5 1,1 0,1",
        };
        const slope = (x: number) => (100 * Math.abs(x - 728)) / 578;
        const band = (text: string, top: (x: number) => number, bottom: (x: number) => number) =>
          [...text].forEach((ch, i) => {
            const x0 = 248 + i * 137;
            const paths = (maze[ch] ?? "")
              .split("|")
              .map((part) =>
                part
                  .split(" ")
                  .map((pair, k) => {
                    const [u, v] = pair.split(",").map(Number);
                    const x = 192 + i * 137 + u * 92 + 10;
                    return `${k ? "L" : "M"}${x},${top(x) + (bottom(x) - top(x)) * v}`;
                  })
                  .join(""),
              )
              .join("");
            ctx.lineCap = "square";
            ctx.lineJoin = "miter";
            for (const [w, color] of [
              [27, LILAC],
              [14, DEEP],
            ] as const) {
              ctx.lineWidth = w * Math.min(1, (bottom(x0) - top(x0)) / 110);
              ctx.strokeStyle = color;
              ctx.stroke(new Path2D(paths));
            }
          });
        band(
          "CLOTHING",
          (x) => 397 + slope(x),
          () => 514,
        );
        band(
          "TEXTILES",
          () => 1097,
          (x) => 1218 - slope(x),
        );
        // 받침대
        for (const [x, r] of [
          [364, 130],
          [733, 154],
          [1102, 134],
        ]) {
          pen(
            `M${x - r},985C${x - r},962 ${x + r},962 ${x + r},985V1030C${x + r},1056 ${x - r},1056 ${x - r},1030ZM${x - r},985C${x - r},1010 ${x + r},1010 ${x + r},985`,
          );
          for (let k = -4; k <= 4; k++) pen(`M${x + (k * r) / 5},1008V1044`, 4);
        }
        // 물레 가락을 안은 여신
        pen(
          "M380,622C366,590 396,572 420,582C448,592 446,630 428,648C410,662 386,652 380,622ZM382,612C400,622 420,612 432,594M378,640C330,664 306,720 292,790C254,850 244,920 264,980M292,790C330,800 370,790 386,740M366,690C400,744 452,772 506,744C536,734 548,700 546,650M400,664L440,716L486,738M386,740C400,820 440,880 474,972M300,980C306,900 330,838 358,852C376,880 344,940 332,984M366,984C368,900 392,846 420,864C424,900 402,950 388,986",
        );
        pen(
          "M330,690C314,720 310,750 306,780M350,690C340,730 336,760 330,786M300,820C284,870 280,920 284,960M420,850C440,900 450,930 456,970",
          4.5,
        );
        pen(
          "M462,708C440,680 456,600 490,582C530,574 548,612 530,650C516,690 490,716 462,708ZM470,690L528,612M462,670L516,596M474,706L532,640M468,590C460,566 480,556 494,566M520,586L556,546",
          5,
        );
        pen("M524,756C516,820 566,844 590,790", 5);
        // 실을 재는 여신
        pen(
          "M596,690C572,650 600,610 632,618C666,630 664,676 640,696C622,712 604,706 596,690ZM600,660C620,668 640,650 646,626M584,700C574,730 604,744 620,722M640,696C650,730 690,750 706,764M604,734C590,800 594,850 604,900C580,940 580,960 600,972C650,1000 700,990 730,962C770,960 800,968 830,912M640,740C660,790 690,810 720,806C760,830 800,826 826,846L836,912M700,766C686,700 670,600 690,578C720,552 752,570 742,610C738,660 720,720 708,764M744,590C760,590 768,604 764,620L826,744L716,804L640,750M826,744C810,770 830,790 856,800",
        );
        pen(
          "M620,770C616,830 620,880 636,930M660,800C640,860 640,900 660,950M700,820C680,870 676,920 690,970M740,830C760,870 750,920 720,950M780,840C800,880 790,910 770,940M820,920L860,976M800,930L826,980M752,976L744,1000",
          4.5,
        );
        pen("M856,800C880,850 940,830 940,770C936,720 850,740 846,690C842,664 850,650 862,640", 5);
        // 실을 뽑는 여신
        pen(
          "M1076,612C1070,580 1096,560 1118,572C1140,590 1134,630 1112,640C1094,642 1080,632 1076,612ZM1080,600C1100,606 1118,596 1126,580M1122,610C1150,620 1166,640 1166,670V742C1180,830 1192,900 1204,972M1112,642C1140,670 1140,700 1120,724C1096,740 1076,740 1062,746C1050,830 1036,900 1008,974M1062,746L1030,766L944,690C930,660 960,650 974,670L1034,730L1084,668",
        );
        pen(
          "M806,628C850,590 960,600 1070,592M806,628C860,650 950,640 1060,618M820,622L1000,612M840,636L1020,622M850,606L980,604M1040,546C1030,580 960,586 900,600",
          5,
        );
        pen(
          "M1090,750C1080,840 1070,900 1050,970M1120,750C1124,840 1110,900 1090,980M1146,740C1156,830 1156,900 1150,976M1160,860C1170,900 1176,940 1180,974",
          4.5,
        );
      });
      line(ctx, "copper", "The Catholic University of Korea", 0, 396, 370, "#C9C9DC", 1.8);
      line(ctx, "copper", "Clothing and Textiles", 0, 430, 230, "#C9C9DC", 1.8);
    },
  },

  // 국어국문학과: 날아오르는 두루미
  korean: {
    ...plain,
    base: "#5C4735",
    sleeve: "#FCFBEF",
    rib: { bg: "#5C4735", line: "#FFFEF6", count: 3 },
    inside: "#4B3929",
    seam: "#3F2F22",
    pocket: { kind: "bar", tilt: 0.16, color: "#FCFBEF" },
    chest: bigC({ fill: WHITE, line: "#CFC8C0", edge: 0.03 }),
    back: (ctx) => {
      catholic(ctx, { fill: WHITE });
      word(ctx, "UNIV.", 0, 146, 40, { fill: WHITE });
      at(ctx, 0, 262, () => {
        ctx.scale(0.29, 0.29);
        ctx.translate(-740, -430);
        const ink = "#F3EADF";
        const pen = (d: string, w = 6) => stroke(ctx, d, w, ink);
        // 뿌리에서 끝까지 뻗은 깃 한 장
        const feather = (x0: number, y0: number, x1: number, y1: number, w: number) => {
          const n = Math.hypot(x1 - x0, y1 - y0);
          const [px, py] = [(-(y1 - y0) / n) * w, ((x1 - x0) / n) * w];
          const [mx, my] = [x0 + (x1 - x0) * 0.72, y0 + (y1 - y0) * 0.72];
          const d = `M${x0},${y0}Q${mx + px},${my + py} ${x1},${y1}Q${mx - px},${my - py} ${x0},${y0}Z`;
          fill(ctx, d, "#5C4735");
          pen(d, 5);
          pen(`M${x0},${y0}L${x0 + (x1 - x0) * 0.86},${y0 + (y1 - y0) * 0.86}`, 2.6);
        };
        // 오른쪽(위로 편) 날개
        const right = [
          [1168, 14],
          [1212, 56],
          [1218, 116],
          [1204, 176],
          [1172, 232],
          [1134, 286],
          [1100, 334],
          [1072, 380],
        ];
        right.forEach(([x, y], i) => feather(960 + i * 6, 250 + i * 24, x, y, 25));
        [
          [1034, 106],
          [1050, 160],
          [1052, 214],
          [1046, 266],
          [1038, 316],
          [1030, 362],
        ].forEach(([x, y], i) => feather(900 + i * 10, 300 + i * 18, x, y, 22));
        pen("M856,344C856,270 880,210 930,176C980,150 1010,130 1034,106");
        // 왼쪽(옆으로 편) 날개
        const left = [
          [246, 440],
          [250, 494],
          [288, 540],
          [350, 570],
          [424, 584],
          [500, 584],
          [572, 576],
          [640, 562],
          [706, 546],
        ];
        left.forEach(([x, y], i) => feather(560 + i * 24, 398 + i * 7, x, y, 24));
        [
          [440, 396],
          [462, 440],
          [508, 476],
          [566, 500],
          [628, 512],
          [690, 512],
          [748, 500],
        ].forEach(([x, y], i) => feather(610 + i * 26, 374 + i * 8, x, y, 22));
        pen("M770,366C700,340 620,346 560,362C510,374 470,384 440,396");
        // 다리
        for (const d of [
          "M996,512C1030,580 1090,670 1140,736L1176,752L1246,848L1166,772L1122,736C1070,660 1020,590 988,520Z",
          "M1034,512C1080,570 1108,610 1112,668L1100,680C1096,620 1060,570 1022,520Z",
        ])
          fill(ctx, d, ink);
        // 몸통과 꽁지
        const body =
          "M720,360C742,352 760,352 776,350H856C920,352 990,390 1010,450C1016,480 1010,510 996,524C930,540 860,530 810,500C770,470 740,420 720,360Z";
        [
          [1076, 470],
          [1070, 510],
          [1010, 566],
          [936, 588],
          [866, 552],
        ].forEach(([x, y], i) => feather(960 - i * 26, 460 + i * 6, x, y, 20));
        fill(ctx, body, "#5C4735");
        pen(body);
        for (const [x, y] of [
          [800, 400],
          [850, 396],
          [900, 410],
          [826, 440],
          [876, 446],
          [930, 452],
          [860, 488],
          [912, 492],
          [962, 486],
        ])
          pen(`M${x - 18},${y}Q${x},${y + 24} ${x + 20},${y - 2}`, 4);
        // 목과 머리, 부리
        const neck =
          "M660,226C664,206 696,204 712,222C722,280 744,330 790,356L728,376C712,330 700,280 676,250Z";
        fill(ctx, neck, "#5C4735");
        pen(neck);
        fill(ctx, "M668,214C680,202 700,204 710,218L690,226Z", "#D98B76");
        circle(ctx, 5, 0, ink, 688, 236);
        fill(ctx, "M556,176L664,208L656,238Z", ink);
      });
      line(ctx, "serif", "The Catholic University of Korea", -26, 384, 232, "#F3EADF", 1);
      line(ctx, "serif", "Korean Language and Literature", -26, 404, 216, "#F3EADF", 1);
    },
  },

  // 경제학과: 수요와 공급 곡선
  economics: {
    ...plain,
    base: "#070733",
    rib: { bg: "#070733", line: WHITE, count: 2, gap: BLACK },
    inside: BLACK,
    seam: "#2B2B5C",
    pocket: { kind: "bar", tilt: 0.08, color: WHITE },
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      stroke(ctx, "M-116,262V20M-116,262H124M-128,38L-116,18L-104,38M106,250L126,262L106,274", 6);
      stroke(ctx, "M-82,62C-62,140 0,194 96,212M-90,212C-10,190 44,130 58,62", 7);
      ctx.save();
      ctx.setLineDash([11, 11]);
      ctx.lineWidth = 6;
      ctx.strokeStyle = WHITE;
      ctx.lineCap = "butt";
      ctx.stroke(new Path2D("M-116,166H-12M-12,166V262"));
      ctx.restore();
      circle(ctx, 8, 0, WHITE, -10, 166);
      line(ctx, "sans", "P", -140, 34, 17, WHITE, 5);
      line(ctx, "sans", "Q", 122, 304, 22, WHITE, 5);
      line(ctx, "sans", "E", -10, 146, 16, WHITE, 5);
      line(ctx, "script", "Department of Economics", 0, 352, 330);
      line(ctx, "script", "The Catholic University of Korea", 0, 394, 410);
    },
  },

  // 컴퓨터정보공학부: CSIE로 만든 불꽃
  computer: {
    ...plain,
    inside: "#CFCFD3",
    pocket: { kind: "bar", tilt: 0.45, color: WHITE },
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      at(ctx, 0, 158, () => shape(ctx, "csie", 1.45));
      line(ctx, "round", "Computer Science", 0, 356, 262, WHITE, 1);
      line(ctx, "round", "Information Engineering", 0, 400, 370, WHITE, 1);
    },
  },

  // 바이오로직스공학부: 온통 검은 잠바에 버건디. 월계수 안의 톱니바퀴·이중나선·주사기
  biologics: {
    ...plain,
    sleeve: "#1A1A1D",
    rib: { bg: BLACK, line: BLACK, count: 2 },
    button: { fill: "#1B1B1E", line: "#4A4A50" },
    pocket: { kind: "line", tilt: 0.42, color: "#4A4A50" },
    chest: bigC({ fill: BLACK, line: BURGUNDY }),
    back: (ctx) => {
      catholic(ctx, { fill: BLACK, line: BURGUNDY });
      at(ctx, 0, 232, () => shape(ctx, "bioGear", 0.84, BURGUNDY));
      line(ctx, "script", "Department of Biological Engineering", 0, 414, 380, BURGUNDY);
    },
  },

  // 약학과: 온통 검은 잠바에 은빛 자수. 뱀이 감은 히기에이아의 그릇과 월계수
  pharmacy: {
    ...plain,
    sleeve: "#1A1A1D",
    rib: { bg: BLACK, line: BLACK, count: 2 },
    button: { fill: "#1B1B1E", line: "#4A4A50" },
    pocket: { kind: "line", tilt: 0.2, color: "#8A8A90" },
    chest: bigC({ fill: "#34343A", line: THREAD }),
    back: (ctx) => {
      arcWord(ctx, "CATHOLIC", 50, 430, 60, { fill: "#4A4A50", line: THREAD });
      arcWord(ctx, "UNIVERSITY OF KOREA", 83, 397, 18, { fill: "#2A2A2E", line: THREAD });
      at(ctx, 0, 258, () => {
        for (const s of [1, -1]) {
          ctx.save();
          ctx.scale(s * 0.86, 0.86);
          shape(ctx, "pharmLaurel", 1, THREAD);
          ctx.restore();
        }
        shape(ctx, "pharmCup", 0.86, THREAD);
        // 그릇 받침: 사진에서 가려진 오른쪽까지 이어 그렸어요
        fill(ctx, "M10,38H18V52C24,57 42,57 56,60V64H-28V60C-14,57 4,57 10,52Z", THREAD);
      });
      line(ctx, "script", "College of Pharmacy", 0, 432, 220, THREAD);
    },
  },

  // AI의공학과: 온통 검은 잠바에 금색. 날개로 쓴 B·M·E와 톱니바퀴 지팡이
  aibme: {
    ...plain,
    sleeve: "#1A1A1D",
    button: { fill: "#1B1B1E", line: "#4A4A50" },
    pocket: { kind: "line", tilt: 0.42, color: "#4A4A50" },
    chest: bigC({ fill: BLACK, line: BRASS }),
    back: (ctx) => {
      catholic(ctx, { fill: BLACK, line: BRASS });
      at(ctx, 0, 214, () => shape(ctx, "aiDove", 0.78, BRASS));
      line(ctx, "script", "Dept. of Artificial Intelligence", 0, 384, 320, BRASS);
      line(ctx, "script", "and Biomedical Engineering", 0, 422, 292, BRASS);
    },
  },

  // IT파이낸스학과: 은행 기둥으로 세운 ITF와 월계수
  itf: {
    ...plain,
    base: "#17305F", // 어림: 시안에 등판 그림만 있어서 그림의 남색을 몸판에 썼어요
    rib: { bg: "#17305F", line: WHITE, count: 2 },
    inside: "#A9A9AE",
    seam: "#0F2247",
    chest: bigC({ fill: WHITE }),
    back: (ctx) =>
      at(ctx, 0, 206, () => {
        circle(ctx, 198, 5);
        shape(ctx, "itfLaurel", 1.02);
        at(ctx, 0, -20, () => {
          fill(ctx, "M0,-150L76,-100H-76ZM-82,2H82V11H-82ZM-90,15H90V24H-90Z");
          for (const d of [
            "M-73,-94H-47V-80H-51V-16H-47V-2H-73V-16H-69V-80H-73Z",
            "M-42,-94H14V-78H-5V-2H-22V-78H-42Z",
            "M19,-94H74V-78H36V-61H69V-46H36V-2H19Z",
          ])
            fill(ctx, d);
        });
        line(ctx, "script", "IT Finance", 0, 46, 128);
      }),
  },

  // 국제경영학과: 경위선을 그은 지구본
  "intl-business": {
    ...plain,
    base: "#1E2140",
    rib: { bg: "#1E2140", line: WHITE, count: 2 },
    inside: "#A9A9AE",
    seam: "#12142B",
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      catholic(ctx, { fill: WHITE });
      univ(ctx, { fill: WHITE });
      at(ctx, 0, 328, () => {
        circle(ctx, 78, 5);
        ctx.beginPath();
        ctx.ellipse(0, 0, 40, 78, 0, 0, Math.PI * 2);
        ctx.stroke();
        stroke(ctx, "M0,-78V78M-78,0H78M-60,-48Q0,-20 60,-48M-60,48Q0,20 60,48", 4.5);
        ring(ctx, "serif", "The Catholic University of Korea", 92, 24, -30);
        ring(ctx, "serif", "CUK global business", 92, 24, 150);
      });
    },
  },

  // 식품영양학과: 잎과 열매가 달린 여섯 갈래
  food: {
    ...plain,
    base: "#14301B",
    rib: { bg: "#14301B", line: WHITE, count: 2 },
    seam: "#0B1D10",
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      catholic(ctx, { fill: WHITE });
      at(ctx, 0, 270, () => {
        circle(ctx, 152, 5);
        circle(ctx, 115, 5);
        ring(ctx, "serif", "Food Science & Nutrition", 123, 32, 0, WHITE, false, 2);
        ring(ctx, "serif", "Since 1969", 122, 32, 180, WHITE, true, 2);
        circle(ctx, 14, 0);
        for (const a of [0, 60, 120, 180, 240, 300]) {
          ctx.save();
          ctx.rotate((a * Math.PI) / 180);
          stroke(ctx, "M0,0V-62", 6);
          if (a % 180 === 0) circle(ctx, 14, 0, WHITE, 0, -76);
          else {
            fill(ctx, "M0,-56C-20,-66 -18,-88 0,-104C18,-88 20,-66 0,-56Z");
            stroke(ctx, "M0,-58V-88", 2.5, "#14301B");
          }
          ctx.restore();
        }
        line(ctx, "serif", "FD.", -48, 76, 34);
        line(ctx, "serif", "NT.", 48, 76, 34);
      });
    },
  },

  // 사회학과: 책 더미 위로 펜을 쥔 주먹
  sociology: {
    ...plain,
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      at(ctx, 0, 158, () => {
        circle(ctx, 162, 5.5);
        shape(ctx, "socioFist", 0.66);
        ring(ctx, "tall", "DEPARTMENT OF SOCIOLOGY", 126, 33, 0, WHITE, false, 2);
        ring(
          ctx,
          "serif",
          "Es kommt darauf an, die Welt zu verändern.",
          132,
          22,
          180,
          WHITE,
          true,
          0.5,
          1.5,
        );
      });
      line(ctx, "script", "Catholic University of Korea", 0, 374, 330);
      line(ctx, "script", "Since 1855", 0, 420, 122);
    },
  },

  // 음악과: 높은음자리표와 낮은음자리표가 만난 하트
  music: {
    ...plain,
    chest: bigC({ fill: WHITE }),
    back: (ctx) => {
      catholic(ctx, { fill: WHITE });
      at(ctx, 0, 232, () => shape(ctx, "musicHeart", 0.92));
      line(ctx, "script", "Department of Music", 0, 418, 280);
    },
  },
};

// 몸판을 한 바퀴 펼친 그림: 양 끝이 앞 중심, 가운데가 등. 위가 어깨, 아래가 밑단.
export function drawVarsity(ctx: Ctx, v: Varsity, W: number, H: number) {
  ctx.fillStyle = v.base;
  ctx.fillRect(0, 0, W, H);
  if (v.cord) {
    ctx.fillStyle = v.cord;
    for (let x = 0; x < W; x += 9) ctx.fillRect(x, 0, 3, H);
  }
  // 밑단 시보리. 앞 여밈 둘레는 줄 없이 단추만
  const { bg, line: stripe, count, gap } = v.rib;
  ctx.fillStyle = bg;
  ctx.fillRect(0, H * 0.855, W, H * 0.145);
  ctx.fillStyle = stripe;
  const ys = count === 3 ? [0.87, 0.897, 0.924] : count === 1 ? [0.885] : [0.877, 0.913];
  for (const y of ys)
    ctx.fillRect(0, H * y, W, H * (count === 3 ? 0.013 : count === 1 ? 0.034 : 0.017));
  ctx.fillStyle = gap ?? bg;
  ctx.fillRect(0, H * 0.855, 84, H * 0.145);
  ctx.fillRect(W - 84, H * 0.855, 84, H * 0.145);
  ctx.fillStyle = v.seam;
  ctx.fillRect(0, H * 0.855, W, 3);
  // 여밈선과 단추. 단추는 선에서 조금 왼쪽 가슴 쪽으로 달려 있어요
  ctx.fillRect(0, 0, 3, H);
  ctx.fillRect(W - 3, 0, 3, H);
  for (const y of [0.24, 0.38, 0.52, 0.66, 0.8, 0.884, 0.925]) {
    circle(ctx, y > 0.85 ? 12 : 16, 0, v.button.fill, 30, H * y);
    circle(ctx, y > 0.85 ? 12 : 16, 4, v.button.line, 30, H * y);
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
