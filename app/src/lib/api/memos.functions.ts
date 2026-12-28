import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { DEFAULT_NICKNAME, MEMO_COLORS, MEMO_MAX } from "../campus-data";
import { bindings } from "../bindings.server";

export type Memo = {
  id: number;
  nickname: string;
  color: string;
  message: string;
  created_at: string;
};

const colorIds = MEMO_COLORS.map((c) => c.id) as [string, ...string[]];

function clean(text: string) {
  // 제어 문자 제거, 공백 정리
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
}

export const listMemos = createServerFn({ method: "GET" }).handler(async () => {
  const { DB } = bindings();
  if (!DB) return { memos: [] as Memo[] };
  const res = await DB.prepare(
    "SELECT id, nickname, color, message, created_at FROM memos WHERE hidden = 0 ORDER BY id DESC LIMIT 120",
  ).all<Memo>();
  return { memos: res.results ?? [] };
});

export const addMemo = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      nickname: z.string().max(40).optional(),
      color: z.enum(colorIds),
      message: z.string().min(1).max(200),
      website: z.string().max(200).optional(), // 자동 등록 방지용 빈 칸
    }),
  )
  .handler(async ({ data }) => {
    const { DB } = bindings();
    if (!DB) return { ok: false as const, error: "지금은 메모를 저장할 수 없어요. 잠시 뒤 다시 시도해 주세요." };
    if (data.website) return { ok: true as const };
    const message = clean(data.message);
    const nickname = clean(data.nickname ?? "").slice(0, 12) || DEFAULT_NICKNAME;
    if (!message) return { ok: false as const, error: "응원 메시지를 적어 주세요." };
    if ([...message].length > MEMO_MAX) {
      return { ok: false as const, error: `응원 메시지는 ${MEMO_MAX}자까지 쓸 수 있어요.` };
    }
    const dup = await DB.prepare(
      "SELECT id FROM memos WHERE message = ? AND created_at > datetime('now', '-2 minutes') LIMIT 1",
    )
      .bind(message)
      .first();
    if (dup) return { ok: false as const, error: "방금 같은 메모가 올라왔어요. 조금 뒤에 다시 남겨 주세요." };
    await DB.prepare("INSERT INTO memos (nickname, color, message) VALUES (?, ?, ?)")
      .bind(nickname, data.color, message)
      .run();
    return { ok: true as const };
  });
