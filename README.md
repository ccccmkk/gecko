# 크레 키우기

사진 속 크레스티드 게코를 그대로 옮긴 3D 육성 게임. 브라우저만 있으면 되고 빌드 과정은 없다.

## 실행

```
python3 -m http.server
```

## 파일

| 파일 | 하는 일 |
|---|---|
| `gecko.js` | 메시, 뼈대 28개, 발 IK, 척추와 꼬리, 혀, 눈 |
| `brain.js` | 걷기, 점프, 벽타기, 눈 핥기, 사냥, 먹기 같은 행동 |
| `world.js` | 사육장과 걸을 수 있는 면 |
| `main.js` | 조명, 카메라, 돌보기, 저장, 3D 도트 모드 |
| `park.js`, `net.js` | 여럿이 함께 산책하는 풀숲, 실시간 연결 |
| `wear.js` | 모자, 목에 거는 것, 색 |
| `cloud.js` | 내 개코 데려오기: 번호로 서버에 저장하고 불러오기 |
| `gecko.bin`, `gecko.json`, `*.webp` | 미리 조형하고 구운 몸과 피부 |

몸과 피부는 `tools/gecko_sculpt.py`가 만든다.

## 비율 근거

- 머리, 눈, 귀, 앞팔, 정강이: Bauer 외(2012)가 잰 자매종 *Correlophus belepensis*의 비율. 크레 본종의 같은 수치는 찾지 못했다
- 꼬리: 같은 논문의 Correlophus 속 기재(몸길이의 80~92%)
- 행동: 낮에는 거의 쉬고, 이동은 모서리를 타고 걷는다. 점프는 겁먹거나 사냥할 때 정도
- 점프 자세: Scientific Reports 11:23043 (2021)

three.js r180 (MIT), 글꼴 Galmuri11 (SIL OFL 1.1)

## 숲 소재
산책하는 숲의 식물, 바위, 나무껍질, 땅, 배경은 [Poly Haven](https://polyhaven.com)의 스캔 소재(CC0)를 줄여서 썼다. `tools/nature_bake.mjs`와 `tools/nature_tex.py`가 `nature/`를 만든다.

## 걸음
발 순서는 측면 순서 대각선 짝(뒷발 다음 0.45박 뒤 같은 쪽 앞발)이고, 보폭과 땅 딛는 비율은 속도로 정한다. 골반과 어깨가 반대로 돌고 꼬리가 골반을 따라 물결친다.
참고: [Reilly & DeLancey 1997](https://journals.biologists.com/jeb/article/200/4/753/7444/Sprawling-Locomotion-in-the-Lizard-Sceloporus), [Jagnandan & Higham 2017](https://www.nature.com/articles/s41598-017-11484-7)

### 움직임을 보고 만든 영상
- 발가락 말기: TikTok @blueridgegeckos (6886177086973693189, 7017641864329268485)
- 걸음, 코 핥기: Instagram @fringemorphs (DHkKKEtMM-Q)
- 서 있는 자세: X @RlbHh8 (1515301867001376769), @leopacresgecko (1791808553969410284)

영상 자체는 쓰지 않았고 움직임만 참고했다.

### 핸들링
- 손 모델: `@webxr-input-profiles/assets`의 generic-hand (MIT, Amazon). `tools/hand_bake.py`로 손바닥 편 자세, 손금과 피부 텍스처, 높이 격자를 굽는다 (`hand.bin/json/webp`). 라이선스는 `hand-LICENSE.txt`
- `hand.js` 손과 소매, `handle.js` 손이 들어와 태우고 꺼내고 내려주는 순서
- 자세가 끊기면 `gecko.js`의 "관성 잇기"가 0.3초에 걸쳐 이어 준다
