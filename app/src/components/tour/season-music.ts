import { useCallback, useEffect, useRef, useState } from "react";

import autumn from "../../assets/bgm/autumn.mp3";
import spring from "../../assets/bgm/spring.mp3";
import summer from "../../assets/bgm/summer.mp3";
import winter from "../../assets/bgm/winter.mp3";
import type { Season } from "../../lib/season";

const SONGS: Record<Season, string> = { spring, summer, autumn, winter };
const FADE = 500; // 곡이 바뀔 때 작아지고 커지는 시간(ms)
// 아주 짧은 무음. 아이폰은 누른 순간에 소리를 낸 플레이어만 나중에도 틀 수 있어요
const SILENCE = "data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==";

class Player {
  private audio = new Audio();
  private urls = new Map<Season, string>();
  private turn = 0; // 가장 나중에 부른 것만 이어 가요
  private wanted = false;
  private loaded: Season | null = null;

  constructor() {
    this.audio.loop = true;
    document.addEventListener("visibilitychange", this.onHide);
  }

  // 버튼을 누른 그 자리에서 불러야 해요
  unlock() {
    this.audio.src = SILENCE;
    this.loaded = null;
    this.audio.play().catch(() => {});
  }

  async play(season: Season) {
    const turn = ++this.turn;
    this.wanted = true;
    const [url] = await Promise.all([this.load(season), this.loaded ? this.fade(0, turn) : null]);
    if (turn !== this.turn) return;
    if (this.loaded !== season) {
      this.audio.src = url;
      this.loaded = season;
    }
    if (document.hidden) return; // 돌아오면 틀어요
    await this.audio.play().catch((err: unknown) => {
      if (turn === this.turn) throw err; // 그사이 끄거나 바꾼 것은 오류가 아니에요
    });
    void this.fade(1, turn);
  }

  async stop() {
    const turn = ++this.turn;
    this.wanted = false;
    await this.fade(0, turn);
    if (turn === this.turn) this.audio.pause();
  }

  dispose() {
    this.turn++;
    this.audio.pause();
    document.removeEventListener("visibilitychange", this.onHide);
    for (const url of this.urls.values()) URL.revokeObjectURL(url);
  }

  // 배포 서버가 나눠 받기(Range)를 하지 않아, 아이폰에서도 나오게 통째로 받아서 틀어요
  private async load(season: Season) {
    const had = this.urls.get(season);
    if (had) return had;
    const res = await fetch(SONGS[season]);
    if (!res.ok) throw new Error(`music ${res.status}`);
    const url = URL.createObjectURL(await res.blob());
    this.urls.set(season, url);
    return url;
  }

  // 아이폰은 볼륨을 바꿀 수 없어 서서히 바뀌지 않고 바로 바뀌어요
  private async fade(to: number, turn: number) {
    const from = this.audio.volume;
    const start = performance.now();
    for (let k = 0; k < 1 && turn === this.turn; ) {
      await new Promise((r) => setTimeout(r, 30));
      if (turn !== this.turn) return;
      k = Math.min(1, (performance.now() - start) / FADE);
      this.audio.volume = from + (to - from) * k;
    }
  }

  // 다른 앱이나 탭을 볼 때는 멈춰요
  private onHide = () => {
    if (document.hidden) this.audio.pause();
    else if (this.wanted && this.loaded) {
      this.audio.volume = 1;
      this.audio.play().catch(() => {});
    }
  };
}

// 계절 음악. 갑자기 소리가 나지 않게 언제나 꺼진 채로 시작하고, 켰을 때만 그 계절 곡을 받아요
export function useSeasonMusic(season: Season, onFail: () => void) {
  const [on, setOn] = useState(false);
  const player = useRef<Player | null>(null);
  const fail = useRef(onFail);
  fail.current = onFail;

  useEffect(() => {
    if (!on) return void player.current?.stop();
    player.current?.play(season).catch((err: unknown) => {
      console.error(err);
      setOn(false);
      fail.current();
    });
  }, [on, season]);

  useEffect(
    () => () => {
      player.current?.dispose();
      player.current = null;
    },
    [],
  );

  const toggle = useCallback(() => {
    if (!on) (player.current ??= new Player()).unlock();
    setOn(!on);
  }, [on]);

  return [on, toggle] as const;
}
