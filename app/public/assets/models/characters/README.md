# 캐릭터 3D 모델(.glb) 넣는 곳

Meshy AI, Tripo 3D, Blender에서 내보낸 `.glb` 파일을 이 폴더에 넣으면 코드 수정 없이 자동으로 캠퍼스 투어(야외·실내)에 반영됩니다. 파일이 없는 캐릭터는 기존 코드 모델이 그대로 보입니다.

## 파일 이름 규칙

| 캐릭터 | 기본 옷차림 | 옷(학잠/과잠) 착용 시 (선택) |
| --- | --- | --- |
| 01. 미디엄 웨이브 | `long.glb` | `long-{outfit}.glb` |
| 02. 숏 보브 / 울프컷 | `short.glb` | `short-{outfit}.glb` |
| 03. 휠체어 | `wheel.glb` | `wheel-{outfit}.glb` |

## 참고
- 키와 발바닥 위치(y=0)는 로더(`glb-loader.ts`)가 자동으로 맞춥니다.
- `short.glb`, `long.glb`에 `Walk`/`Idle` 애니메이션이 들어 있으면 걸을 때 자동 재생됩니다.
- `wheel.glb`는 리깅 없이 정적 모델로 넣으면 이동 시 자연스럽게 연출됩니다.
