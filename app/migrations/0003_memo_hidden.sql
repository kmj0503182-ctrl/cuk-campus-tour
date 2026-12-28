-- 구글 시트의 '숨김' 칸과 이어지는 표시. 1이면 투어에 보이지 않습니다.
ALTER TABLE memos ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0;
