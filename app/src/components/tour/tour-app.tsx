import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";

import {
  AED_AT,
  AED_NEAR,
  BUILDINGS,
  CONTACT_EMAIL,
  OSM_COPYRIGHT_URL,
  floorText,
  ELEVATORS,
  NICHOLS_DOORS,
  SURVEY_2026,
  MEMO_BUILDING,
  DEFAULT_NICKNAME,
  MEMO_COLORS,
  MEMO_MAX,
  memoHex,
  type MemoColorId,
} from "../../lib/campus-data";
import { addMemo, listMemos, type Memo } from "../../lib/api/memos.functions";
import { COLLEGES, findDepartment, type OutfitId } from "../../lib/departments";
import { CAMPUS_MAP, MAP_PINS, MAP_VIEW, pinAt } from "../../lib/campus-map";
import { INDOOR_ENTRIES, INDOOR_PLANS } from "../../lib/indoor-plan";
import { findRoute, type RouteGuide } from "../../lib/route-guides";
import type { CampusScene, Caution, GuideState, Spot } from "./campus-scene";
import { SEASONS, seasonOf, type Season } from "../../lib/season";
import type { CharacterId, Ride } from "./characters";
import type { Portraits } from "./glb-loader";
import { MoveStick } from "./move-stick";
import { Icon } from "./icons";
import { IndoorDialog } from "./indoor-dialog";
import { GuideBar, RouteDialog } from "./route-guide";
import { developPhoto, type Photo } from "./photo";
import { PhotoDialog } from "./photo-dialog";
import { INSIDE } from "@/lib/inside";
import { useSeasonMusic } from "./season-music";
import { useViewSettings, ViewDialog } from "./view-settings";

type DialogKind = "help" | "write" | "browse" | "map" | "contact" | "view" | "character" | "varsity" | null;

// 고르기 창에 쓰는 이름. 모델은 characters.ts에 있고, 3D 코드와 함께 나중에 불러와요.
const CHARACTER_LIST: { id: CharacterId; name: string; note: string }[] = [
  { id: "short", name: "학생1", note: "초록 옷" },
  { id: "long", name: "학생2", note: "주황 옷" },
  { id: "wheel", name: "학생3", note: "노랑 옷, 휠체어" },
];
const RIDES: { id: Ride; name: string; toast: string; steep: string }[] = [
  { id: "alone", name: "혼자 다니기", toast: "경사로와 엘리베이터로 다녀요", steep: "혼자 오르내리기에는 가파른 길이에요. 엘리베이터 길이 있으면 그쪽이 편해요" },
  { id: "together", name: "밀어주는 사람과 함께", toast: "밀어주는 사람과 함께 경사로와 엘리베이터로 다녀요", steep: "가파른 길이니 함께 천천히 이동해 주세요" },
  { id: "power", name: "전동휠체어로 다니기", toast: "전동휠체어로 경사로와 엘리베이터를 다녀요", steep: "가파른 길이니 속도를 줄여 이동해 주세요" },
];
const LOOK_KEY = "cuk-tour-look";
const SEASON_KEY = "cuk-tour-season";
const FALLING: Partial<Record<Season, string>> = { spring: "꽃잎", autumn: "낙엽", winter: "눈" }; // 계절마다 흩날리는 것
const SPOT_KEY = "cuk-tour-spot";
const NEAR_START = 5; // 정문 시작 자리에서 이만큼(칸) 안이면 따로 묻지 않아요

// 지난번에 이 기기에서 고른 캐릭터와 옷
function readLook(): { character: CharacterId; ride: Ride; outfit: OutfitId | null; dept: string | null } {
  const look = { character: "short" as CharacterId, ride: "alone" as Ride, outfit: null as OutfitId | null, dept: null as string | null };
  try {
    const saved = JSON.parse(window.localStorage.getItem(LOOK_KEY) ?? "null") as {
      character?: string;
      ride?: string;
      jacket?: boolean;
      varsity?: boolean;
      dept?: string | null;
    } | null;
    look.character = CHARACTER_LIST.find((c) => c.id === saved?.character)?.id ?? look.character;
    look.ride = RIDES.find((r) => r.id === saved?.ride)?.id ?? look.ride;
    const last = findDepartment(saved?.dept);
    look.dept = last?.name ?? null;
    if (saved?.jacket) look.outfit = "school";
    else if (saved?.varsity) look.outfit = last?.outfit ?? null;
  } catch {
    // 저장소를 쓸 수 없으면 기본 모습으로 시작해요
  }
  return look;
}

// 지난번에 이 기기에서 나간 자리
function readSpot(): Spot | null {
  try {
    const s = JSON.parse(window.localStorage.getItem(SPOT_KEY) ?? "null") as Partial<Spot> | null;
    return s && [s.x, s.z, s.yaw].every((n) => Number.isFinite(n)) ? (s as Spot) : null;
  } catch {
    return null;
  }
}

function writeSpot(spot: Spot | null) {
  try {
    if (spot) window.localStorage.setItem(SPOT_KEY, JSON.stringify(spot));
    else window.localStorage.removeItem(SPOT_KEY);
  } catch {
    // 저장소를 쓸 수 없으면 다음에도 정문에서 시작해요
  }
}

// 짧은 괄호 안, 괄호 뒤 조사, 날짜가 다른 줄로 떨어지지 않게 붙여요: "(1층 N109)에"
const glue = (text: string) => text.replace(/\((?=[가-힣])/g, "$&\u2060").replace(/\([^()]{1,11}\)/g, (m) => m.replaceAll(" ", "\u00a0")).replace(/\)(?=[가-힣])|(?<=\w)-(?=\w)/g, "$&\u2060");

function useDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      d.querySelector<HTMLElement>("[data-first]")?.focus(); // 긴 창이 아래쪽 단추부터 보이지 않게
    }
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const handler = () => onClose();
    d.addEventListener("close", handler);
    return () => d.removeEventListener("close", handler);
  }, [onClose]);
  return ref;
}

function timeAgo(iso: string) {
  const t = new Date(iso.replace(" ", "T") + "Z").getTime();
  if (Number.isNaN(t)) return "";
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return "방금 전";
  if (m < 60) return `${m}분 전`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}일 전`;
  return new Date(t).toLocaleDateString("ko-KR");
}

export function TourApp() {
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<CampusScene | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [season, setSeason] = useState<Season>("spring"); // 화면이 열리면 지난번에 고른 계절이나 지금 계절로 바꿔요
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [toast, setToast] = useState("");
  const [dressing, setDressing] = useState(false); // 캐릭터나 옷의 모델을 기다리는 중
  const [slowDress, setSlowDress] = useState(false); // 금방 끝나지 않아 안내를 띄울지
  const [liftFor, setLiftFor] = useState<{ id: string; dir: "up" | "down" } | null>(null);
  const [passFor, setPassFor] = useState<{ id: string; next: string | null } | null>(null); // 니콜스관 1층을 지나갈지 묻고 있는 문
  const [enterFor, setEnterFor] = useState<string | null>(null); // 들어갈지 묻고 있는 건물
  const [character, setCharacter] = useState<CharacterId>("short");
  const [ride, setRide] = useState<Ride>("alone"); // 휠체어로 다니는 방식
  const [outfit, setOutfit] = useState<OutfitId | null>(null); // 입고 있는 학잠이나 과잠
  const [dept, setDept] = useState<string | null>(null); // 지난번에 고른 과잠의 학과
  const [firstPerson, setFirstPerson] = useState(false);
  const [caution, setCaution] = useState<Caution>(null);
  const [indoor, setIndoor] = useState<string | null>(null); // 들어가 있는 건물
  const [resume, setResume] = useState<{ spot: Spot; place: string | null } | null>(null);
  const [photo, setPhoto] = useState<Photo | "failed" | null>(null); // 방금 찍은 인증샷
  const [routeId, setRouteId] = useState<string | null>(null); // 가는 길 창에 펼친 건물
  const [guiding, setGuiding] = useState<GuideState | null>(null); // 3D로 따라가는 중인 길
  const guideBarRef = useRef<HTMLDivElement>(null);
  const developing = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const mapBtnRef = useRef<HTMLButtonElement>(null);
  const [view, changeView] = useViewSettings();
  const [music, toggleMusic] = useSeasonMusic(season, () => setToast("음악을 틀 수 없어요. 잠시 뒤 다시 눌러 주세요"));
  const gateRef = useRef<Spot | null>(null); // 정문 시작 자리
  const cardHeadingRef = useRef<HTMLHeadingElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const qc = useQueryClient();

  const memosQuery = useQuery({
    queryKey: ["memos"],
    queryFn: () => listMemos(),
    refetchInterval: 60_000,
  });
  const memos: Memo[] = memosQuery.data?.memos ?? [];

  const openBuilding = useCallback((id: string, fromList = false) => {
    if (fromList) {
      returnFocusRef.current = document.activeElement as HTMLElement | null;
      sceneRef.current?.focusBuilding(id);
    }
    setActiveId(id);
  }, []);

  const closeCard = useCallback(() => {
    setActiveId(null);
    const back = returnFocusRef.current;
    returnFocusRef.current = null;
    if (back && document.contains(back)) back.focus();
  }, []);

  // 3D 장면은 브라우저에서만 불러옵니다.
  useEffect(() => {
    let disposed = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const first = readLook(); // 처음부터 고른 모습으로 불러와, 쓰지 않을 모델을 받지 않아요
    // 캠퍼스를 짓는 동안 캐릭터도 함께 받아요
    void import("./glb-loader").then(({ preloadCharacter }) => preloadCharacter(first.character, first.outfit)).catch(() => undefined);
    import("./campus-scene")
      .then(({ CampusScene }) => {
        if (disposed || !stageRef.current) return;
        try {
          const scene = new CampusScene(
            stageRef.current,
            {
              onBuilding: (id) => openBuilding(id),
              onElevator: (id, dir) => setLiftFor({ id, dir }),
              onPass: (id, next) => setPassFor({ id, next }),
              onEnter: (id) => setEnterFor(id),
              onNotice: (text) => setToast(text),
              onDressing: setDressing,
              onCaution: (kind) => setCaution(kind),
              onGuide: setGuiding,
            },
            { reducedMotion: reduced, character: first.character, outfit: first.outfit },
          );
          sceneRef.current = scene;
          const spot = readSpot();
          const start = scene.getSpot();
          gateRef.current = start;
          if (spot && Math.hypot(spot.x - start.x, spot.z - start.z) > NEAR_START) {
            setResume({ spot, place: scene.placeName(spot.x, spot.z) });
          }
          // 바로 반영해서 첫 장면과 함께 가림막을 걷어요. 미루면 다음 장면들을 그리느라 늦게 걷혀요
          flushSync(() => setStatus("ready"));
        } catch (err) {
          console.error(err);
          setStatus("failed");
        }
      })
      .catch(() => setStatus("failed"));
    return () => {
      disposed = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [openBuilding]);

  useEffect(() => {
    setSlowDress(false);
    if (!dressing) return;
    const t = window.setTimeout(() => setSlowDress(true), 300);
    return () => window.clearTimeout(t);
  }, [dressing]);

  // 첫 모습이 나온 뒤 한가할 때, 옷을 입고 벗을 때 쓸 모델을 미리 받아요. 데이터 절약 모드에서는 꾸미기 메뉴를 펼칠 때 받아요
  useEffect(() => {
    const thrifty = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (status !== "ready" || dressing || (thrifty && !menuOpen)) return;
    const t = window.setTimeout(
      () => {
        void import("./glb-loader")
          .then(({ preloadCharacter }) => {
            preloadCharacter(character, "school");
            preloadCharacter(character, null);
          })
          .catch(() => undefined);
      },
      menuOpen ? 0 : 1000,
    );
    return () => window.clearTimeout(t);
  }, [menuOpen, dressing, character, status]);

  // 고른 계절이 있으면 그 계절로, 없으면 오늘 날짜의 계절로 시작해요
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(SEASON_KEY);
    } catch {
      // 저장소를 쓸 수 없으면 오늘 계절로 시작해요
    }
    setSeason(SEASONS.find((s) => s.id === saved)?.id ?? seasonOf(new Date()));
  }, []);

  const pickSeason = (next: Season) => {
    setSeason(next);
    try {
      window.localStorage.setItem(SEASON_KEY, next);
    } catch {
      // 기억하지 못해도 이번 산책에는 그대로 적용돼요
    }
  };

  // 지난번에 고른 캐릭터와 옷을 이 기기에서 기억해요
  useEffect(() => {
    const look = readLook();
    setCharacter(look.character);
    setRide(look.ride);
    setOutfit(look.outfit);
    setDept(look.dept);
  }, []);

  const saveLook = (next: { character?: CharacterId; ride?: Ride; outfit?: OutfitId | null; dept?: string }) => {
    const look = { character, ride, outfit, dept, ...next };
    try {
      window.localStorage.setItem(
        LOOK_KEY,
        JSON.stringify({ character: look.character, ride: look.ride, jacket: look.outfit === "school", varsity: look.outfit !== null && look.outfit !== "school", dept: look.dept }),
      );
    } catch {
      // 기억하지 못해도 이번 산책에는 그대로 적용돼요
    }
  };

  useEffect(() => {
    sceneRef.current?.setRide(ride);
    sceneRef.current?.setCharacter(character);
  }, [character, ride, status]);

  useEffect(() => {
    sceneRef.current?.setOutfit(outfit);
  }, [outfit, status]);

  useEffect(() => {
    sceneRef.current?.setFirstPerson(firstPerson);
  }, [firstPerson, status]);

  useEffect(() => {
    sceneRef.current?.setFalling(view.falling);
  }, [view.falling, status]);

  // 나간 자리를 기억해요. 고르는 중이거나 아직 움직이지 않았으면 지난번 자리를 덮어쓰지 않아요
  useEffect(() => {
    const scene = sceneRef.current;
    if (status !== "ready" || resume || !scene) return;
    let last = scene.getSpot();
    const gate = gateRef.current ?? last;
    const save = () => {
      const now = scene.getSpot();
      if (Math.hypot(now.x - last.x, now.z - last.z) < 0.5) return;
      last = now;
      writeSpot(Math.hypot(now.x - gate.x, now.z - gate.z) > NEAR_START ? now : null);
    };
    const timer = window.setInterval(save, 2000);
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", save);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", save);
    };
  }, [status, resume]);

  // 버튼을 누른 뒤 바로 방향키로 움직일 수 있게 지도로 초점을 돌려요
  const backToStage = () => stageRef.current?.focus({ preventScroll: true });

  useEffect(() => {
    sceneRef.current?.setSeason(season);
  }, [season, status]);

  useEffect(() => {
    sceneRef.current?.setKeyboardEnabled(dialog === null && liftFor === null && passFor === null && enterFor === null && resume === null && indoor === null && photo === null && routeId === null);
  }, [dialog, liftFor, passFor, enterFor, resume, indoor, photo, routeId, status]);

  // 실내에 있는 동안 바깥 장면은 그리지 않아요
  useEffect(() => {
    sceneRef.current?.setPaused(indoor !== null);
  }, [indoor, status]);

  const takePhoto = async (take: () => { shot: HTMLCanvasElement; place: string } | undefined) => {
    if (developing.current) return;
    developing.current = true;
    try {
      const taken = take();
      if (taken) setPhoto(await developPhoto(taken.shot, taken.place, indoor ? "" : "© OpenStreetMap contributors"));
    } catch (err) {
      console.error(err);
      setPhoto("failed");
    } finally {
      developing.current = false;
    }
  };
  const closePhoto = useCallback(() => setPhoto(null), []);

  const leaveIndoor = useCallback(() => {
    setIndoor(null);
    stageRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (activeId) cardHeadingRef.current?.focus();
  }, [activeId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menuOpen && dialog === null && photo === null) {
        setMenuOpen(false);
        menuRef.current?.querySelector("button")?.focus();
        return;
      }
      if (e.key === "Escape" && activeId && dialog === null && photo === null && routeId === null) closeCard();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeId, dialog, photo, routeId, menuOpen, closeCard]);

  // 글씨 크기가 바뀌면 3D 이름표의 자리를 다시 재요
  useEffect(() => {
    sceneRef.current?.remeasureLabels();
  }, [view, status]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const active = BUILDINGS.find((b) => b.id === activeId) ?? null;
  const closeDialog = useCallback(() => setDialog(null), []);
  const pickPlace = (id: string) => {
    setDialog(null);
    openBuilding(id, true);
    returnFocusRef.current = mapBtnRef.current; // 창이 닫히니 안내를 닫으면 지도 버튼으로 돌아가요
  };
  const inVarsity = outfit !== null && outfit !== "school";
  const wear = (next: OutfitId | null) => {
    setOutfit(next);
    saveLook({ outfit: next });
  };
  const closeRoute = useCallback(() => setRouteId(null), []);
  const walkRoute = (guide: RouteGuide) => {
    setRouteId(null);
    setActiveId(null);
    setMenuOpen(false);
    setCharacter("wheel"); // 이번 산책에만 바꾸고 기억하지는 않아요
    sceneRef.current?.startGuide(guide);
    window.setTimeout(() => guideBarRef.current?.focus({ preventScroll: true })); // 창이 닫히며 돌아간 초점을 안내로 옮겨요
  };
  const closeStart = useCallback(() => {
    setResume(null);
    stageRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="ct-root" data-season={season} data-view={firstPerson ? "first" : "third"} data-card={active ? "open" : undefined} data-guide={guiding ? "on" : undefined} data-text={view.text} data-contrast={view.contrast ? "high" : undefined}>
      <div
        ref={stageRef}
        className="ct-stage"
        data-tour-stage="1"
        tabIndex={0}
        role="region"
        aria-label="3D 캠퍼스 지도. 화살표 키나 W, A, S, D 키로 아바타를 움직일 수 있어요. 건물 정보는 아래 지도·건물 찾기에서도 볼 수 있어요."
      />

      {status !== "ready" && (
        <div className="ct-veil" role="status">
          {status === "loading" ? (
            <p>캠퍼스를 짓는 중이에요…</p>
          ) : (
            <p>
              이 기기에서는 3D 지도를 열 수 없어요.
              <br />
              아래 지도·건물 찾기에서 건물 안내를 볼 수 있어요.
            </p>
          )}
        </div>
      )}

      <header className="ct-top">
        <a className="ct-brand" href="/" aria-label="성심교정 3D 투어 처음으로">
          <img src="/assets/cuk-emblem.png" alt="" width={44} height={33} />
          <span className="ct-brand-text">
            <strong>성심교정 3D 투어</strong>
            <small>가톨릭대학교 온라인 캠퍼스 산책</small>
          </span>
        </a>
        <div className="ct-top-actions">
          <div className="ct-season" role="group" aria-label="계절">
            {SEASONS.map((s) => (
              <button key={s.id} type="button" aria-pressed={season === s.id} onClick={() => pickSeason(s.id)}>
                <Icon kind={s.id} size={18} /> {s.name}
              </button>
            ))}
          </div>
          {/* 좁은 휴대폰 화면에서는 단추 네 개 대신 고르는 칸 하나로 */}
          <select className="ct-season-pick" aria-label="계절" value={season} onChange={(e) => pickSeason(e.target.value as Season)}>
            {SEASONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button type="button" className="ct-help-btn" onClick={() => setDialog("help")} aria-label="조작법 안내">
            ?
          </button>
        </div>
      </header>

      {active && (
        <BuildingCard
          key={active.id}
          buildingId={active.id}
          headingRef={cardHeadingRef}
          onClose={closeCard}
          onWrite={() => setDialog("write")}
          onRoute={findRoute(active.id) ? () => setRouteId(active.id) : undefined}
          onEnter={
            INDOOR_PLANS[active.id] && status === "ready"
              ? () => {
                  sceneRef.current?.focusBuilding(active.id); // 나오면 그 건물 출입구 앞이에요
                  setActiveId(null);
                  setIndoor(active.id);
                }
              : undefined
          }
        />
      )}
      {indoor && <IndoorDialog planId={indoor} character={character} ride={ride} outfit={outfit} paused={photo !== null} onPhoto={takePhoto} onExit={leaveIndoor} />}

      <div className="ct-caution" role="status" aria-live="polite">
        {caution && (
          <p>
            <Icon kind="warning" size={28} />
            <span>
              <strong>
                {caution === "barrier" ? "차단기가 닫혀 있을 수도 있어요" : caution === "cobble" ? "주의: 울퉁불퉁한 돌길이에요" : "주의: 급한 경사로예요"}
              </strong>
              {caution === "barrier" ? "마리아관 앞 차단기와 달리 리모컨으로 열 수 없어요. 안쪽 길은 가파르니 도와주는 사람과 함께 가세요" : caution === "cobble" ? "바닥이 고르지 않아 천천히 지나가요. 가장자리 길이 더 편해요" : RIDES.find((r) => r.id === ride)?.steep}
            </span>
          </p>
        )}
      </div>

      <p className="ct-legend">
        <span aria-hidden="true" /> 노란 길은 급한 경사로예요 (전동휠체어 권장)
      </p>

      <div className="ct-bottom">
        {status === "ready" && <MoveStick onMove={(x, y) => sceneRef.current?.setStick(x, y)} />}
        {guiding && (
          <GuideBar
            state={guiding}
            barRef={guideBarRef}
            onResume={() => {
              setCharacter("wheel");
              sceneRef.current?.resumeGuide();
              backToStage();
            }}
            onList={() => setRouteId(guiding.id)}
            onStop={() => {
              sceneRef.current?.stopGuide();
              backToStage();
            }}
          />
        )}
        <div className="ct-dock-row">
          <div className="ct-dock">
            <button type="button" className="ct-dock-btn ct-write-btn" onClick={() => setDialog("browse")}>
              <Icon kind="note" size={20} />
              <span>
                메모<span className="ct-long"> 구경하기 &amp; 남기기</span>
              </span>
              <span className="ct-count" aria-label={`걸린 메모 ${memos.length}개`}>
                {memos.length}
              </span>
            </button>
            <button type="button" className="ct-dock-btn ct-map-btn" ref={mapBtnRef} onClick={() => setDialog("map")}>
              <Icon kind="map" size={20} />
              <span className="ct-menu-name">지도·건물 찾기</span>
            </button>
            <button type="button" className="ct-dock-btn" disabled={status !== "ready"} onClick={() => void takePhoto(() => sceneRef.current?.takePhoto())}>
              <Icon kind="camera" size={20} /> 인증샷
            </button>
            <div className="ct-menu-wrap" ref={menuRef}>
              <button
                type="button"
                className="ct-dock-btn ct-menu-btn"
                aria-expanded={menuOpen}
                aria-controls="ct-menu"
                onClick={() => setMenuOpen((v) => !v)}
              >
                <Icon kind={menuOpen ? "close" : "sliders"} size={20} />
                {/* 두 이름을 겹쳐 두어, 펼쳐도 단추 너비와 옆 메뉴 자리가 그대로예요 */}
                <span className="ct-menu-swap">
                  <span data-off={menuOpen || undefined}>꾸미기 및 설정</span>
                  <span data-off={!menuOpen || undefined}>닫기</span>
                </span>
              </button>
              {/* 닫기를 누를 때까지 펼쳐 둬요. 마우스나 손가락으로 골랐으면 바로 걸을 수 있게 초점을 3D 화면으로 돌려요 */}
              <div id="ct-menu" className="ct-tools" role="group" aria-label="꾸미기 및 설정" hidden={!menuOpen} onClick={(e) => e.detail > 0 && backToStage()}>
                <button type="button" disabled={status !== "ready"} onClick={() => setDialog("character")}>
                  <Icon kind="character" />
                  <span>캐릭터</span>
                </button>
                <button
                  type="button"
                  disabled={status !== "ready"}
                  data-on={outfit === "school"}
                  onClick={() => {
                    wear(outfit === "school" ? null : "school");
                  }}
                >
                  <Icon kind="jacket" />
                  <span>{outfit === "school" ? "학잠 벗기" : "학잠 입기"}</span>
                </button>
                <button
                  type="button"
                  disabled={status !== "ready"}
                  data-on={inVarsity}
                  onClick={() => {
                    if (!inVarsity) return setDialog("varsity");
                    wear(null);
                  }}
                >
                  <Icon kind="varsity" />
                  <span>{inVarsity ? "과잠 벗기" : "과잠 입기"}</span>
                </button>
                <button
                  type="button"
                  disabled={status !== "ready"}
                  data-on={firstPerson}
                  onClick={() => {
                    setFirstPerson((v) => !v);
                  }}
                >
                  <Icon kind="eye" />
                  <span>{firstPerson ? "3인칭으로" : "1인칭으로"}</span>
                </button>
                <button
                  type="button"
                  data-on={music}
                  onClick={() => {
                    toggleMusic();
                  }}
                >
                  <Icon kind="music" />
                  <span>{music ? "음악 끄기" : "음악 켜기"}</span>
                </button>
                {FALLING[season] && (
                  <button
                    type="button"
                    disabled={status !== "ready"}
                    data-on={view.falling}
                    onClick={() => {
                      changeView({ falling: !view.falling });
                    }}
                  >
                    <Icon kind={season} />
                    <span>
                      {FALLING[season]} 날림 {view.falling ? "끄기" : "켜기"}
                    </span>
                  </button>
                )}
                <button type="button" onClick={() => setDialog("view")}>
                  <Icon kind="contrast" />
                  <span>화면 설정</span>
                </button>
              </div>
            </div>
          </div>
        </div>
        <p className="ct-foot">
          제작: 가톨릭대학교 장애학생지원센터<span className="ct-foot-dot"> · </span>
          <span className="ct-attrib">
            <span className="ct-attrib-lead">지도 데이터 </span>
            <a href={OSM_COPYRIGHT_URL} target="_blank" rel="noopener noreferrer">
              © OpenStreetMap contributors
            </a>
            {" · "}
            <button type="button" onClick={() => setDialog("contact")}>
              수정 제안
            </button>
          </span>
        </p>
      </div>

      <StartDialog
        open={resume !== null}
        place={resume?.place ?? null}
        onResume={() => {
          if (resume && !sceneRef.current?.resumeAt(resume.spot)) setToast("지난번 자리로 갈 수 없어 정문에서 시작해요");
          closeStart();
        }}
        onGate={closeStart}
      />
      <ElevatorDialog
        lift={liftFor}
        onYes={(side) => {
          if (liftFor) sceneRef.current?.rideElevator(liftFor.id, liftFor.dir, side);
          setLiftFor(null);
        }}
        onNo={() => {
          sceneRef.current?.cancelPending();
          setLiftFor(null);
        }}
      />
      <PassDialog
        door={passFor}
        onYes={(to) => {
          sceneRef.current?.passThrough(to);
          setPassFor(null);
        }}
        onNo={() => {
          sceneRef.current?.cancelPending();
          setPassFor(null);
        }}
      />
      <EnterDialog
        planId={enterFor}
        onYes={() => {
          setActiveId(null);
          setIndoor(enterFor);
          setEnterFor(null);
        }}
        onNo={() => setEnterFor(null)}
      />
      <MapDialog open={dialog === "map"} onClose={closeDialog} onPick={pickPlace} activeId={activeId} sceneRef={sceneRef} />
      <RouteDialog id={routeId} now={guiding && guiding.id === routeId && guiding.phase !== "arrived" ? guiding.step : null} canWalk={status === "ready"} onWalk={walkRoute} onClose={closeRoute} />
      <CharacterDialog
        open={dialog === "character"}
        current={character}
        ride={ride}
        outfit={outfit}
        onClose={closeDialog}
        onPick={(id) => {
          setCharacter(id);
          saveLook({ character: id });
          if (id !== "wheel") setDialog(null); // 휠체어는 이어서 다니는 방식을 골라요
        }}
        onRide={(next) => {
          setRide(next.id);
          saveLook({ ride: next.id });
          setDialog(null);
          setToast(next.toast);
        }}
      />
      <VarsityDialog
        open={dialog === "varsity"}
        last={dept}
        onClose={closeDialog}
        onWear={(name) => {
          const found = findDepartment(name);
          if (!found) return;
          setDept(name);
          setOutfit(found.outfit);
          saveLook({ outfit: found.outfit, dept: name });
          setDialog(null);
        }}
      />
      <PhotoDialog photo={photo} onClose={closePhoto} />
      <ViewDialog open={dialog === "view"} view={view} onChange={changeView} onClose={closeDialog} />
      <HelpDialog open={dialog === "help"} onClose={closeDialog} />
      <ContactDialog open={dialog === "contact"} onClose={closeDialog} />
      <MemoDialog
        slide={dialog === "write" || dialog === "browse" ? dialog : null}
        onSlide={setDialog}
        onClose={closeDialog}
        memos={memos}
        loading={memosQuery.isLoading}
        onSaved={() => void qc.invalidateQueries({ queryKey: ["memos"] })}
      />

      <div className="ct-toast" role="status" aria-live="polite">
        {toast || (slowDress && status === "ready" && !indoor ? "캐릭터를 준비하는 중이에요…" : "")}
      </div>
    </div>
  );
}

function CharacterDialog({
  open,
  current,
  ride,
  outfit,
  onClose,
  onPick,
  onRide,
}: {
  open: boolean;
  current: CharacterId;
  outfit: OutfitId | null;
  onClose: () => void;
  onPick: (id: CharacterId) => void;
  ride: Ride;
  onRide: (next: (typeof RIDES)[number]) => void;
}) {
  const ref = useDialog(open, onClose);
  const rideRef = useRef<HTMLDivElement>(null);
  const cache = useRef<Record<string, Portraits>>({});
  const [pics, setPics] = useState<Portraits>({});
  useEffect(() => {
    if (!open) return;
    const key = outfit ?? "none";
    if (cache.current[key]) {
      setPics(cache.current[key]);
      return;
    }
    let alive = true;
    import("./glb-loader")
      .then(({ renderPortraits }) => renderPortraits(outfit))
      .then((made) => {
        if (CHARACTER_LIST.every((c) => made[c.id])) cache.current[key] = made; // 빠진 그림이 있으면 다음에 다시 그려요
        if (alive) setPics(made);
      })
      .catch(() => undefined); // 그림을 못 그려도 이름으로 고를 수 있어요
    return () => {
      alive = false;
    };
  }, [open, outfit]);
  return (
    <dialog ref={ref} className="ct-dialog ct-dialog--character" aria-labelledby="ct-character-title">
      <div className="ct-browse-head">
        <h2 id="ct-character-title">캐릭터 고르기</h2>
        <button type="button" className="ct-x" onClick={onClose} aria-label="캐릭터 고르기 닫기">
          <Icon kind="close" size={18} />
        </button>
      </div>
      <ul className="ct-character-list">
        {CHARACTER_LIST.map((c) => (
          <li key={c.id}>
            <button type="button" aria-pressed={c.id === current} onClick={() => {
                onPick(c.id);
                if (c.id === "wheel") window.setTimeout(() => rideRef.current?.scrollIntoView({ block: "nearest" }));
              }}
            >
              <span className="ct-character-pic">{pics[c.id] && <img src={pics[c.id]} alt="" width={120} height={140} />}</span>
              <strong>{c.name}</strong>
              <small>{c.id === current ? "지금 이 모습" : outfit ? `${outfit === "school" ? "학잠" : "과잠"}${c.id === "wheel" ? ", 휠체어" : ""}` : c.note}</small>
            </button>
          </li>
        ))}
      </ul>
      <div ref={rideRef} aria-live="polite">
        {current === "wheel" && (
          <div className="ct-ride" role="group" aria-labelledby="ct-ride-title">
            <h3 id="ct-ride-title">어떻게 다닐까요?</h3>
            {RIDES.map((r) => (
              <button key={r.id} type="button" aria-pressed={ride === r.id} onClick={() => onRide(r)}>
                {r.name}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="ct-character-note">휠체어로 다닐 때는 경사로와 엘리베이터로 이어진 길을 안내하고, 노란 급경사로에서는 주의할 점을 알려 드려요.</p>
    </dialog>
  );
}

// 과잠 입기: 처음에는 학과를 고르고, 다음부터는 지난번 학과의 과잠을 입을지 물어요
function VarsityDialog({
  open,
  last,
  onClose,
  onWear,
}: {
  open: boolean;
  last: string | null;
  onClose: () => void;
  onWear: (dept: string) => void;
}) {
  const ref = useDialog(open, onClose);
  const selectRef = useRef<HTMLSelectElement>(null);
  const [picking, setPicking] = useState(false); // "학과 바꾸기"를 눌렀는지
  const [name, setName] = useState("");
  const [pics, setPics] = useState<Partial<Record<OutfitId, { front: string; back: string }>>>({});
  const [failed, setFailed] = useState(false);
  const picked = findDepartment(name);
  const wanted = picked?.outfit;
  useEffect(() => {
    if (!open) return;
    setPicking(false);
    setName("");
  }, [open]);
  useEffect(() => {
    if (picking) selectRef.current?.focus();
  }, [picking]);
  useEffect(() => {
    if (!wanted || pics[wanted]) return;
    let alive = true;
    setFailed(false);
    import("./outfit-preview")
      .then(({ renderOutfit }) => {
        const made = renderOutfit(wanted);
        if (alive) setPics((p) => ({ ...p, [wanted]: made }));
      })
      .catch(() => alive && setFailed(true)); // 그림을 못 그려도 입을 수는 있어요
    return () => {
      alive = false;
    };
  }, [wanted, pics]);
  const pic = wanted && pics[wanted];
  const asking = last !== null && !picking;
  return (
    <dialog ref={ref} className="ct-dialog ct-dialog--start ct-dialog--varsity" aria-labelledby="ct-varsity-title">
      <button type="button" className="ct-x" onClick={onClose} aria-label="과잠 입기 닫기">
        <Icon kind="close" size={18} />
      </button>
      {asking ? (
        <>
          <h2 id="ct-varsity-title" data-long={last.length > 9}>
            <span>{last}</span> <span>과잠을 입을까요?</span>
          </h2>
          <div className="ct-start-actions">
            <button type="button" className="ct-help-close" onClick={() => onWear(last)}>
              <span>{last}</span> <span>과잠 입기</span>
            </button>
            <button type="button" className="ct-card-done" onClick={() => setPicking(true)}>
              학과 바꾸기
            </button>
          </div>
        </>
      ) : (
        <>
          <h2 id="ct-varsity-title">어떤 학과신가요?</h2>
          <select ref={selectRef} className="ct-dept" aria-labelledby="ct-varsity-title" value={name} onChange={(e) => setName(e.target.value)}>
            <option value="" disabled>
              학과를 골라 주세요
            </option>
            {COLLEGES.map((c) => (
              <optgroup key={c.name} label={c.name}>
                {c.departments.map((d) => (
                  <option key={d.name} value={d.name} disabled={!d.outfit}>
                    {d.outfit ? d.name : `${d.name} (준비 중)`}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {picked ? (
            <>
              <div className="ct-varsity-pics" aria-busy={!pic && !failed}>
                {(["front", "back"] as const).map((side) => (
                  <figure key={side}>
                    <div>{pic && <img src={pic[side]} alt={`${picked.name} 과잠 ${side === "front" ? "앞모습" : "뒷모습"}`} width={240} height={210} />}</div>
                    <figcaption>{side === "front" ? "앞" : "뒤"}</figcaption>
                  </figure>
                ))}
              </div>
              <button type="button" className="ct-help-close" onClick={() => onWear(picked.name)}>
                <span>[{picked.name}]</span> <span>과잠 입기</span>
              </button>
            </>
          ) : (
            <p className="ct-varsity-note">과잠이 준비된 학과부터 고를 수 있어요.</p>
          )}
        </>
      )}
    </dialog>
  );
}

// 자동심장충격기 위치. 이 건물에 없으면 가까운 건물의 위치를 알려 줘요
function AedInfo({ id }: { id: string }) {
  const own = AED_AT[id];
  const near = AED_NEAR[id] ?? [];
  return (
    <section className="ct-aed" aria-label="자동심장충격기(AED) 위치">
      <h3>자동심장충격기(AED)</h3>
      {!own && <p>학교 목록에 이곳의 AED는 없어요. 지도에서 가까운 건물의 위치예요.</p>}
      <ul>
        {own
          ? own.map((t) => <li key={t}>{glue(t)}</li>)
          : near.flatMap((n) => {
              const name = BUILDINGS.find((x) => x.id === n)?.shortName;
              // 기숙사 10층처럼 멀리 올라가야 하는 곳은 빼고 앞의 두 곳만
              return AED_AT[n].slice(0, 2).map((t) => <li key={n + t}>{glue(`${name} ${t}`)}</li>);
            })}
      </ul>
    </section>
  );
}

function BuildingCard({
  buildingId,
  headingRef,
  onClose,
  onWrite,
  onEnter,
  onRoute,
}: {
  buildingId: string;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onClose: () => void;
  onWrite: () => void;
  onEnter?: () => void;
  onRoute?: () => void;
}) {
  const b = BUILDINGS.find((x) => x.id === buildingId)!;
  const hid = useId();
  return (
    <aside className="ct-card" role="dialog" aria-modal="false" aria-labelledby={hid}>
      <div className="ct-card-head">
        <h2 id={hid} ref={headingRef} tabIndex={-1}>
          {glue(b.name)}
        </h2>
        <button type="button" className="ct-card-close" onClick={onClose} aria-label={`${b.name} 안내 닫기`}>
          <Icon kind="close" size={18} />
        </button>
      </div>
      <p className="ct-card-intro">{glue(b.intro)}</p>
      {floorText(b) && <p className="ct-card-floors">{glue(floorText(b) ?? "")}</p>}
      {onRoute && (
        <button type="button" className="ct-card-cta ct-card-enter" onClick={onRoute}>
          정문에서 가는 길 보기
        </button>
      )}
      <ul className="ct-card-details">
        {b.details.map((d) => (
          <li key={d}>{glue(d)}</li>
        ))}
      </ul>
      {INSIDE[b.id] && (
        <section className="ct-inside" aria-label="건물 안에 있는 곳">
          <h3>건물 안에 있는 곳</h3>
          <dl>
            {INSIDE[b.id].map((f) => (
              <div key={f.floor}>
                <dt>{f.floor}</dt>
                {f.places.map(([name, room]) => (
                  <dd key={name}>
                    {glue(name)}
                    {room && <span className="ct-room">{room}</span>}
                  </dd>
                ))}
              </div>
            ))}
          </dl>
        </section>
      )}
      {onEnter && (
        <button type="button" className="ct-card-cta ct-card-enter" onClick={onEnter}>
          실내 둘러보기 · {INDOOR_PLANS[b.id].floorName}
        </button>
      )}
      {b.homepage && (
        <a className="ct-card-link" href={b.homepage.href} target="_blank" rel="noreferrer">
          {b.homepage.label} <Icon kind="outside" size={18} />
          <span className="ct-sr">(새 창)</span>
        </a>
      )}
      <section className="ct-access" aria-label="편의시설과 접근성 안내">
        <h3>
          <Icon kind="wheelchair" size={20} /> 편의시설 · 접근성
        </h3>
        <ul>
          {b.access.map((a) => (
            <li key={a}>{glue(a)}</li>
          ))}
        </ul>
      </section>
      <AedInfo id={b.id} />
      {SURVEY_2026[b.id] && (
        <section className="ct-survey" aria-label="이용 참고">
          <h3>이용 참고</h3>
          <ul>
            {SURVEY_2026[b.id].map((t) => (
              <li key={t}>{glue(t)}</li>
            ))}
          </ul>
        </section>
      )}
      {b.id === MEMO_BUILDING && (
        <button type="button" className="ct-card-cta" onClick={onWrite}>
          성당 앞 광장에 응원 메모 남기기
        </button>
      )}
      <button type="button" className="ct-card-done" onClick={onClose}>
        닫기
      </button>
    </aside>
  );
}

// 다시 들어왔을 때 시작할 곳 고르기. 창을 그냥 닫으면 정문에서 시작해요
function StartDialog({
  open,
  place,
  onResume,
  onGate,
}: {
  open: boolean;
  place: string | null;
  onResume: () => void;
  onGate: () => void;
}) {
  const ref = useDialog(open, onGate);
  return (
    <dialog ref={ref} className="ct-dialog ct-dialog--start" aria-labelledby="ct-start-title" aria-describedby="ct-start-desc">
      <h2 id="ct-start-title">어디에서 시작할까요?</h2>
      <p id="ct-start-desc" className="ct-lift-desc">
        {place ? `지난번에는 ${place} 근처까지 둘러봤어요.` : "지난번에 둘러보던 곳이 있어요."}
      </p>
      <div className="ct-start-actions">
        <button type="button" className="ct-help-close" onClick={onResume} autoFocus>
          지난번 자리에서 이어서
        </button>
        <button type="button" className="ct-card-done" onClick={onGate}>
          정문에서 시작
        </button>
      </div>
    </dialog>
  );
}

function ElevatorDialog({
  lift,
  onYes,
  onNo,
}: {
  lift: { id: string; dir: "up" | "down" } | null;
  onYes: (side?: boolean) => void;
  onNo: () => void;
}) {
  const ref = useDialog(lift !== null, onNo);
  const cfg = ELEVATORS.find((l) => l.id === lift?.id) ?? ELEVATORS[0];
  const down = lift?.dir === "down";
  return (
    <dialog ref={ref} className="ct-dialog ct-dialog--lift" aria-labelledby="ct-lift-title" aria-describedby="ct-lift-desc">
      <p className="ct-lift-icon"><Icon kind="lift" size={44} /></p>
      <h2 id="ct-lift-title">{down ? cfg.down : cfg.up}</h2>
      <p id="ct-lift-desc" className="ct-lift-desc">
        {glue(down ? cfg.downDesc : cfg.upDesc)}
      </p>
      <div className="ct-form-actions">
        <button type="button" className="ct-cancel" onClick={onNo}>
          아니요
        </button>
        <button type="button" className="ct-lift-yes" onClick={() => onYes()} autoFocus>
          {down ? (cfg.yesDown ?? "네, 1층으로 이동") : (cfg.yesUp ?? "네, 4층으로 이동")}
        </button>
        {!down && cfg.side && (
          <button type="button" className="ct-lift-yes" onClick={() => onYes(true)}>
            {cfg.side.yes}
          </button>
        )}
      </div>
    </dialog>
  );
}

function PassDialog({ door, onYes, onNo }: { door: { id: string; next: string | null } | null; onYes: (to: string) => void; onNo: () => void }) {
  const ref = useDialog(door !== null, onNo);
  const here = NICHOLS_DOORS.find((d) => d.id === door?.id) ?? NICHOLS_DOORS[0];
  // 길을 안내하던 중이면 가던 길에 맞는 문 하나만 보여 줘요
  const outs = NICHOLS_DOORS.filter((d) => d !== here && (!door?.next || d.id === door.next));
  return (
    <dialog ref={ref} className="ct-dialog ct-dialog--lift" aria-labelledby="ct-pass-title" aria-describedby="ct-pass-desc">
      <h2 id="ct-pass-title">{glue("니콜스관 1층 안으로 지나가시겠습니까?")}</h2>
      <p id="ct-pass-desc" className="ct-lift-desc">
        {glue(`${here.name}에 도착했어요. 1층 출입구 세 곳은 안에서 이어져 있어요. 건물이 닫힌 시간에는 지나갈 수 없어요.`)}
      </p>
      <div className="ct-form-actions ct-pass-actions">
        {outs.map((d, i) => (
          <button key={d.id} type="button" className="ct-lift-yes" onClick={() => onYes(d.id)} autoFocus={i === 0}>
            {glue(`${d.name}${d.name.endsWith("문") ? "으로" : "로"} 나가기`)}
            <small>{glue(d.hint)}</small>
          </button>
        ))}
        <button type="button" className="ct-cancel" onClick={onNo}>
          아니요
        </button>
      </div>
    </dialog>
  );
}

function EnterDialog({ planId, onYes, onNo }: { planId: string | null; onYes: () => void; onNo: () => void }) {
  const ref = useDialog(planId !== null, onNo);
  const entry = INDOOR_ENTRIES.find((e) => e.id === planId) ?? INDOOR_ENTRIES[0];
  return (
    <dialog ref={ref} className="ct-dialog ct-dialog--lift" aria-labelledby="ct-enter-title" aria-describedby="ct-enter-desc">
      <h2 id="ct-enter-title">{glue(entry.ask)}</h2>
      <p id="ct-enter-desc" className="ct-lift-desc">
        실내 배치를 3D로 걸어서 둘러볼 수 있어요. 나오면 지금 이 자리로 돌아와요.
      </p>
      <div className="ct-form-actions">
        <button type="button" className="ct-cancel" onClick={onNo}>
          아니요
        </button>
        <button type="button" className="ct-lift-yes" onClick={onYes} autoFocus>
          네, 입장할게요
        </button>
      </div>
    </dialog>
  );
}

const PLACES = [...BUILDINGS].sort((a, b) => Number(a.mapNo) - Number(b.mapNo)); // 학교 지도 번호 순서
const LEGEND: [string, string][] = [
  ["me", "지금 내 위치"],
  ["steep", "급한 경사로 (전동휠체어 권장)"],
  ["elevator", "승강기"],
  ["lift", "리프트"],
  ["stairs", "계단"],
  ["gate", "바리게이트"],
  ["charge", "전동휠체어 충전"],
  ["rest", "장애학생용 휴게실 (밤비노관 3층 BA308)"],
  ["nurse", "보건실"],
  ["bus", "버스정류장"],
];
const viewPct = (x: number, y: number) => ({ left: `${((x - MAP_VIEW.x) / MAP_VIEW.w) * 100}%`, top: `${((y - MAP_VIEW.y) / MAP_VIEW.h) * 100}%` });

// 지도와 건물 목록을 한 창에. 지도의 번호나 목록의 이름을 누르면 그 건물로 가요
function MapDialog({
  open,
  onClose,
  onPick,
  activeId,
  sceneRef,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (id: string) => void;
  activeId: string | null;
  sceneRef: React.RefObject<CampusScene | null>;
}) {
  const ref = useDialog(open, onClose);
  const paneRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [lit, setLit] = useState<string | null>(null); // 가리키고 있는 건물
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    if (!open) return;
    setLit(null);
    let alive = true;
    let timer = 0;
    import("./campus-scene").then(({ toMapRatio }) => {
      if (!alive) return;
      const tick = () => {
        const p = sceneRef.current?.getPosition();
        if (!p) return;
        const r = toMapRatio(p.x, p.z);
        setPos({ x: r.left * CAMPUS_MAP.width, y: r.top * CAMPUS_MAP.height });
      };
      tick();
      timer = window.setInterval(tick, 500);
    });
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [open, sceneRef]);
  // 크게 볼 때는 내 위치가 가운데 오게
  useEffect(() => {
    const pane = paneRef.current;
    if (!pane || !zoomed) return;
    const at = pos ?? { x: MAP_VIEW.x + MAP_VIEW.w / 2, y: MAP_VIEW.y + MAP_VIEW.h / 2 };
    pane.scrollLeft = ((at.x - MAP_VIEW.x) / MAP_VIEW.w) * pane.scrollWidth - pane.clientWidth / 2;
    pane.scrollTop = ((at.y - MAP_VIEW.y) / MAP_VIEW.h) * pane.scrollHeight - pane.clientHeight / 2;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 크기를 바꾼 순간에만 옮겨요
  }, [zoomed]);
  // 번호 표시가 작아서, 누른 곳에서 가장 가까운 건물을 골라요
  const nearest = (e: React.MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const scale = box.width / MAP_VIEW.w;
    const x = MAP_VIEW.x + (e.clientX - box.left) / scale;
    const y = MAP_VIEW.y + (e.clientY - box.top) / scale;
    let best = Math.max(24 / scale, 42);
    let id: string | null = null;
    for (const key of Object.keys(MAP_PINS)) {
      const [px, py] = pinAt(key, zoomed);
      const d = Math.hypot(px - x, py - y);
      if (d < best) {
        best = d;
        id = key;
      }
    }
    return id;
  };
  return (
    <dialog ref={ref} className="ct-dialog ct-dialog--map" aria-labelledby="ct-map-title">
      <div className="ct-browse-head">
        <h2 id="ct-map-title" tabIndex={-1} data-first>
          지도·건물 찾기
        </h2>
        <button type="button" className="ct-x" onClick={onClose} aria-label="지도·건물 찾기 닫기">
          <Icon kind="close" size={18} />
        </button>
      </div>
      <div className="ct-map-body">
        <div className="ct-map-side">
          <div className="ct-map-frame">
            <div className="ct-map-pane" ref={paneRef} data-zoomed={zoomed}>
              <div
                className="ct-map-wrap"
                data-lit={lit ? "" : undefined}
                onClick={(e) => {
                  const id = nearest(e);
                  if (id) onPick(id);
                }}
                onMouseMove={(e) => setLit(nearest(e))}
                onMouseLeave={() => setLit(null)}
              >
                <img
                  src={CAMPUS_MAP.href}
                  width={CAMPUS_MAP.width}
                  height={CAMPUS_MAP.height}
                  alt="가톨릭대학교 성심교정 배리어프리 캠퍼스맵. 건물 번호와 급한 경사로, 승강기, 리프트, 계단 위치가 표시되어 있어요. 건물은 아래 목록에서도 고를 수 있어요."
                />
                {/* 같은 건물을 목록에서 고를 수 있어 화면 낭독기에는 읽히지 않게 해요 */}
                {PLACES.map((b) => (
                  <span key={b.id} className="ct-map-pin" aria-hidden="true" data-lit={lit === b.id || undefined} data-active={activeId === b.id || undefined} style={viewPct(...pinAt(b.id, zoomed))}>
                    {b.mapNo}
                    {lit === b.id && <em data-below={MAP_PINS[b.id][1] < 200 || undefined}>{b.shortName}</em>}
                  </span>
                ))}
                {pos && (
                  <span className="ct-map-me" style={viewPct(pos.x, pos.y)}>
                    <span className="ct-map-dot" aria-hidden="true" />
                    <span className="ct-map-tag">지금 여기</span>
                  </span>
                )}
              </div>
            </div>
            <button type="button" className="ct-map-zoom" aria-pressed={zoomed} onClick={() => setZoomed((v) => !v)}>
              {zoomed ? "작게 보기" : "크게 보기"}
            </button>
          </div>
        </div>
        <ol className="ct-place-list" aria-label="건물 목록">
          {PLACES.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                className={activeId === b.id ? "is-active" : ""}
                aria-current={activeId === b.id ? "true" : undefined}
                data-lit={lit === b.id || undefined}
                onClick={() => onPick(b.id)}
                onMouseEnter={() => setLit(b.id)}
                onMouseLeave={() => setLit(null)}
                onFocus={() => setLit(b.id)}
                onBlur={() => setLit(null)}
              >
                <span className="ct-place-num" aria-hidden="true">
                  {b.mapNo}
                </span>
                <span>{glue(b.name)}</span>
                {findRoute(b.id) && <span className="ct-place-route">가는 길</span>}
              </button>
            </li>
          ))}
        </ol>
        <div className="ct-map-note">
          <ul>
            {LEGEND.map(([kind, name]) => (
              <li key={kind}>
                <i data-kind={kind} aria-hidden="true" /> {name}
              </li>
            ))}
          </ul>
          <a href={CAMPUS_MAP.href} target="_blank" rel="noopener noreferrer">
            학교 지도 원본 보기
          </a>
        </div>
      </div>
    </dialog>
  );
}

function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useDialog(open, onClose);
  return (
    <dialog ref={ref} className="ct-dialog ct-dialog--help" aria-labelledby="ct-help-title">
      <h2 id="ct-help-title" tabIndex={-1} data-first>이렇게 둘러보세요</h2>
      <dl className="ct-help-list">
        <div>
          <dt>걷기</dt>
          <dd>바닥을 누르면 걸어가요. PC는 방향키나 WASD로, 휴대폰은 동그란 막대를 끌어서 걸어가요.</dd>
        </div>
        <div>
          <dt>둘러보기</dt>
          <dd>화면을 끌면 돌아가요. 두 손가락이나 휠로 확대해요.</dd>
        </div>
        <div>
          <dt>건물 안내</dt>
          <dd>건물을 누르거나 ‘지도·건물 찾기’에서 지도의 번호나 이름을 골라요.</dd>
        </div>
        <div>
          <dt>가는 길</dt>
          <dd>니콜스관, 학생미래인재관, 중앙도서관은 건물 안내에서 정문부터 계단 없이 가는 길을 볼 수 있어요.</dd>
        </div>
        <div>
          <dt>동그라미</dt>
          <dd>파란색은 엘리베이터, 초록색은 실내 입구예요. 위에 서면 물어봐요.</dd>
        </div>
        <div>
          <dt>노란 길</dt>
          <dd>급한 경사로예요. 휠체어는 엘리베이터 길로 안내해요.</dd>
        </div>
        <div>
          <dt>꾸미기 및 설정</dt>
          <dd>캐릭터, 옷, 1인칭, 계절 음악, 꽃잎·낙엽·눈 날림, 글씨 크기를 바꿔요.</dd>
        </div>
      </dl>
      <button type="button" className="ct-help-close" onClick={onClose}>
        알겠어요
      </button>
    </dialog>
  );
}

// 틀린 곳이나 고칠 점을 만든 사람에게 알리는 창
function ContactDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useDialog(open, onClose);
  return (
    <dialog ref={ref} className="ct-dialog ct-dialog--contact" aria-labelledby="ct-contact-title">
      <div className="ct-browse-head">
        <h2 id="ct-contact-title">수정 제안</h2>
        <button type="button" className="ct-x" onClick={onClose} aria-label="수정 제안 닫기">
          <Icon kind="close" size={18} />
        </button>
      </div>
      <p>실제와 다른 곳이나 고칠 점이 있으면 만든 사람에게 알려 주세요. 어느 건물이나 길인지 적어 주시면 찾기 쉬워요.</p>
      <a className="ct-card-link" href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("[성심교정 3D 투어] 수정 제안")}`}>
        이메일 보내기
      </a>
      <p className="ct-contact-mail">{CONTACT_EMAIL}</p>
    </dialog>
  );
}

function WriteForm({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [nickname, setNickname] = useState("");
  const [color, setColor] = useState<MemoColorId>("peach");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: (fd: { nickname: string; color: MemoColorId; message: string; website: string }) =>
      addMemo({ data: fd }),
  });
  const count = [...message].length;

  useEffect(() => {
    if (open) setError("");
  }, [open]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const website = String(new FormData(e.currentTarget).get("website") ?? "");
    if (!message.trim()) return setError("응원 메시지를 적어 주세요.");
    if (count > MEMO_MAX) return setError(`응원 메시지는 ${MEMO_MAX}자까지 쓸 수 있어요.`);
    try {
      const res = await mutation.mutateAsync({ nickname, color, message, website });
      if (!res.ok) return setError(res.error);
      setMessage("");
      onSaved();
    } catch {
      setError("저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.");
    }
  };

  return (
    <form onSubmit={submit} noValidate>
      <h3 className="ct-slide-title">예수성심광장에 응원 메모 남기기</h3>
      <label className="ct-field">
        <span>닉네임 (선택)</span>
        <input
          value={nickname}
          onChange={(e) => setNickname(e.target.value.slice(0, 12))}
          maxLength={12}
          placeholder={DEFAULT_NICKNAME}
          autoComplete="off"
        />
      </label>
      <fieldset className="ct-colors">
        <legend>메모 색상</legend>
        <div>
          {MEMO_COLORS.map((c) => (
            <label key={c.id} className="ct-color" style={{ background: c.hex }}>
              <input
                type="radio"
                name="color"
                value={c.id}
                checked={color === c.id}
                onChange={() => setColor(c.id)}
              />
              <span>{c.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="ct-field">
        <span>
          응원 메시지 <em>(필수)</em>
        </span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          required
          aria-required="true"
          aria-invalid={error ? "true" : undefined}
          aria-describedby="ct-write-count ct-write-note ct-write-error"
          placeholder="예: 다들 이번 학기도 힘내요!"
          style={{ background: memoHex(color) }}
        />
      </label>
      <p id="ct-write-count" className={`ct-counter ${count > MEMO_MAX ? "is-over" : ""}`}>
        {count} / {MEMO_MAX}자
      </p>
      <input className="ct-hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <p id="ct-write-note" className="ct-privacy">
        실명, 연락처 등 개인정보는 작성하지 말아 주세요.
      </p>
      <p id="ct-write-error" className="ct-error" role="alert">
        {error}
      </p>
      <div className="ct-form-actions">
        <button type="button" className="ct-cancel" onClick={onClose}>
          취소
        </button>
        <button type="submit" className="ct-submit" disabled={mutation.isPending}>
          {mutation.isPending ? "거는 중…" : "메모 걸기"}
        </button>
      </div>
    </form>
  );
}

type MemoSlide = "write" | "browse";

// 메모 구경하기와 남기기를 옆으로 넘겨 보는 창
function MemoDialog({
  slide,
  onSlide,
  onClose,
  memos,
  loading,
  onSaved,
}: {
  slide: MemoSlide | null;
  onSlide: (slide: MemoSlide) => void;
  onClose: () => void;
  memos: Memo[];
  loading: boolean;
  onSaved: () => void;
}) {
  const open = slide !== null;
  const ref = useDialog(open, onClose);
  const track = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  const timer = useRef(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const el = track.current;
    const jump = !wasOpen.current;
    wasOpen.current = open;
    if (!open) return setNotice("");
    if (!el) return;
    const still = jump || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: slide === "write" ? el.clientWidth : 0, behavior: still ? "instant" : "smooth" });
    // 가려진 쪽에 초점이 남지 않게
    const lost = !jump && (document.activeElement === document.body || document.activeElement?.closest("[inert]"));
    if (lost) ref.current?.querySelector<HTMLElement>('.ct-slide-tabs [aria-pressed="true"]')?.focus();
  }, [open, slide, ref]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // 손가락으로 넘기면 멈춘 쪽을 골라요
  const settle = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const el = track.current;
      if (!el?.clientWidth) return;
      const now: MemoSlide = el.scrollLeft > el.clientWidth / 2 ? "write" : "browse";
      if (slide && now !== slide) onSlide(now);
    }, 140);
  };

  return (
    <dialog ref={ref} className="ct-dialog ct-dialog--memo" aria-labelledby="ct-memo-title">
      <div className="ct-browse-head">
        <h2 id="ct-memo-title">응원 메모</h2>
        <button type="button" className="ct-x" onClick={onClose} aria-label="응원 메모 닫기">
          <Icon kind="close" size={18} />
        </button>
      </div>
      <div className="ct-slide-tabs" role="group" aria-label="메모 구경하기와 남기기">
        <button type="button" aria-pressed={slide === "browse"} onClick={() => onSlide("browse")}>
          구경하기 <span className="ct-count">{memos.length}</span>
        </button>
        <button type="button" aria-pressed={slide === "write"} onClick={() => onSlide("write")}>
          남기기
        </button>
      </div>
      <div className="ct-slides" ref={track} onScroll={settle}>
        <section className="ct-slide ct-slide--browse" aria-label="메모 구경하기" inert={slide !== "browse"}>
          <div>
            <p className="ct-memo-notice" role="status">
              {notice}
            </p>
            <MemoList memos={memos} loading={loading} onWrite={() => onSlide("write")} />
          </div>
        </section>
        <section className="ct-slide" aria-label="메모 남기기" inert={slide !== "write"}>
          <WriteForm
            open={open}
            onClose={onClose}
            onSaved={() => {
              onSaved();
              setNotice("응원 메모가 성당 앞 광장에 걸렸어요!");
              onSlide("browse");
            }}
          />
        </section>
      </div>
    </dialog>
  );
}

function MemoList({ memos, loading, onWrite }: { memos: Memo[]; loading: boolean; onWrite: () => void }) {
  if (loading) return <p className="ct-empty">메모를 불러오는 중이에요…</p>;
  if (memos.length === 0)
    return (
      <div className="ct-empty">
        <p>아직 걸린 메모가 없어요. 첫 번째 응원을 남겨 주세요!</p>
        <button type="button" className="ct-first" onClick={onWrite}>
          첫 메모 남기기
        </button>
      </div>
    );
  return (
    <ul className="ct-memo-list">
      {memos.map((m) => (
        <li key={m.id} className="ct-memo" style={{ background: memoHex(m.color) }}>
          <p className="ct-memo-msg">{m.message}</p>
          <p className="ct-memo-meta">
            <span>{m.nickname}</span>
            <time dateTime={m.created_at}>{timeAgo(m.created_at)}</time>
          </p>
        </li>
      ))}
    </ul>
  );
}
