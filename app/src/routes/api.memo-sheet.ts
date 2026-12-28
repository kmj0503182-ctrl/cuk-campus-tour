import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { bindings } from "../lib/bindings.server";

// 구글 시트의 Apps Script(sheets/memo-sheet.gs)가 부르는 주소.
// 시트의 숨김 칸을 데이터베이스에 반영하고, 시트에 아직 없는 메모를 돌려줘요.
const PAGE = 500;
const ids = z.array(z.number().int().positive()).max(20000).default([]);
const bodySchema = z.object({ after: z.number().int().min(0), hide: ids, show: ids });

async function sameSecret(a: string, b: string) {
  const enc = new TextEncoder();
  const [x, y] = (await Promise.all([a, b].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))))).map((d) => new Uint8Array(d));
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/memo-sheet")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { DB, MEMO_SHEET_SECRET } = bindings();
        if (!DB || !MEMO_SHEET_SECRET) return reply({ error: "not_configured" }, 503);
        const given = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
        if (!(await sameSecret(given, MEMO_SHEET_SECRET))) return reply({ error: "unauthorized" }, 401);
        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return reply({ error: "bad_request" }, 400);
        const { after, hide, show } = parsed.data;
        const mark = (to: 0 | 1, list: number[]) =>
          DB.prepare("UPDATE memos SET hidden = ? WHERE hidden <> ? AND id IN (SELECT value FROM json_each(?))").bind(to, to, JSON.stringify(list));
        const [hid, shown, rows] = await DB.batch<{ id: number }>([
          mark(1, hide),
          mark(0, show),
          DB.prepare("SELECT id, nickname, message, created_at, hidden FROM memos WHERE id > ? ORDER BY id LIMIT ?").bind(after, PAGE),
        ]);
        return reply({
          memos: rows.results,
          more: rows.results.length === PAGE,
          changed: (hid.meta.changes ?? 0) + (shown.meta.changes ?? 0),
        });
      },
    },
  },
});
