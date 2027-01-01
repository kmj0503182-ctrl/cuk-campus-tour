# 캐릭터 3D 모델(.glb) 넣는 곳

Meshy AI, Tripo 3D, Blender에서 내보낸 `.glb` 파일을 이 폴더에 넣으면 코드 수정 없이 자동으로 캠퍼스 투어(야외·실내)에 반영됩니다. 파일이 없는 캐릭터는 기존 코드 모델이 그대로 보입니다.

## 파일 이름 규칙

| 캐릭터 | 기본 옷차림 | 옷(학잠/과잠) 착용 시 (선택) |
| --- | --- | --- |
| 01. 미디엄 웨이브 | `long.glb` | `long-{outfit}.glb` |
| 02. 숏 보브 / 울프컷 | `short.glb` | `short-{outfit}.glb` |
| 03. 휠체어 | `wheel.glb` | `wheel-{outfit}.glb` |

옷 전용 파일(`{캐릭터}-{outfit}.glb`)을 넣으면 `glb-loader.ts`의 `OWN_MODELS`에도 이름을 적어야 합니다. 옷 전용 파일이 없으면 `{캐릭터}-varsity.glb`(`short`·`long`·`wheel` 모두 있음)에 학과별 색과 무늬를 자동으로 입힙니다. 잠바의 몸판은 #FF0000, 소매는 #0000FF, 시보리는 #00FF00 단색이고, 색마다 uv가 한 점에 모여 있어야 합니다.

## 참고
- 키와 발바닥 위치(y=0)는 로더(`glb-loader.ts`)가 자동으로 맞춥니다.
- 애니메이션은 이름에 `Idle`과 `Walking`이 들어 있으면 서 있을 때와 걸을 때 재생됩니다. 앞으로 나아가지 않는 제자리 동작이어야 합니다.
- 앉기와 눕기는 애니메이션 없이 `glb-pose.ts`가 뼈를 접어서 만듭니다. `LeftUpLeg`, `RightForeArm` 같은 Meshy 뼈 이름이 그대로 있어야 합니다.
- `wheel.glb`는 **휠체어 없이 서 있는 사람만** 뼈대와 함께 넣습니다. 앱이 기존 휠체어에 태우고, 벤치나 침대로 옮길 때는 휠체어를 옆에 세워 둡니다. 뼈대가 없는 모델을 넣으면 통째로 움직이고, 옮겨 앉을 때는 기존 코드 모델이 보입니다.

## 새 파일을 넣기 전에 용량 줄이기
받은 파일은 그림이 커서 그대로 넣으면 3MB 가까이 됩니다. 아래 순서로 줄이면 겉모습은 같고 1MB 아래로 내려갑니다.

```bash
npx @gltf-transform/cli@4 resample in.glb a.glb
npx @gltf-transform/cli@4 resize a.glb b.glb --width 1024 --height 1024
npx @gltf-transform/cli@4 webp b.glb c.glb --quality 90
npx @gltf-transform/cli@4 quantize c.glb out.glb
```

`{캐릭터}-varsity.glb`에는 마지막 `quantize`를 하지 않습니다(`c.glb`를 씁니다). 옷 무늬를 입힐 때 그림 자리(uv)가 0~1을 넘어서, 줄인 숫자로는 담지 못합니다.
