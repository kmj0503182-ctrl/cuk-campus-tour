import { useEffect, useRef, useState } from "react";

import { Icon } from "./icons";
import type { Photo } from "./photo";

// 찍은 인증샷을 보고 저장하거나 공유하는 창
export function PhotoDialog({ photo, onClose }: { photo: Photo | "failed" | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const shot = photo === "failed" ? null : photo;
  const canShare = shot !== null && typeof navigator.canShare === "function" && navigator.canShare({ files: [shot.file] });

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (photo && !d.open) d.showModal();
    if (!photo && d.open) d.close();
    setError("");
  }, [photo]);

  useEffect(() => {
    if (shot) return () => URL.revokeObjectURL(shot.url);
  }, [shot]);

  const share = async () => {
    if (!shot) return;
    setError("");
    try {
      await navigator.share({ files: [shot.file] });
    } catch (err) {
      // 공유 창을 그냥 닫은 것은 오류가 아니에요
      if ((err as Error).name !== "AbortError") setError("공유하지 못했어요. 사진 저장을 눌러 주세요.");
    }
  };

  return (
    <dialog ref={ref} className="ct-dialog ct-dialog--photo" aria-labelledby="ct-photo-title" onClose={onClose}>
      <div className="ct-browse-head">
        <h2 id="ct-photo-title">{photo === "failed" ? "사진을 찍지 못했어요" : "찰칵! 인증샷이에요"}</h2>
        <button type="button" className="ct-x" onClick={onClose} aria-label="인증샷 닫기">
          <Icon kind="close" size={18} />
        </button>
      </div>
      {photo === "failed" && <p className="ct-photo-note">창을 닫고 한 번 더 찍어 주세요.</p>}
      {shot && (
        <>
          <img className="ct-photo" src={shot.url} alt={`${shot.place}에서 찍은 3D 투어 인증샷`} />
          <div className="ct-photo-actions">
            {canShare && (
              <button type="button" className="ct-help-close" onClick={share}>
                공유하기
              </button>
            )}
            <a className={canShare ? "ct-card-done" : "ct-help-close"} href={shot.url} download={shot.file.name}>
              사진 저장
            </a>
          </div>
          <p className="ct-error" role="alert">
            {error}
          </p>
          {canShare && <p className="ct-photo-note">아이폰은 공유하기에서 &lsquo;이미지 저장&rsquo;을 고르면 사진 앱에 들어가요.</p>}
        </>
      )}
    </dialog>
  );
}
