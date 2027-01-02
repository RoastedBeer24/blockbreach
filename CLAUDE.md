# blockbreach (가제)

1인칭 PvE 전술 FPS. 블록형 3D 픽셀.
무엇을 만드는지는 `docs/brief.md`에 있다. 작업 전에 먼저 읽는다. 기획서(`docs/design.md`)가 생기면 그것이 앞선다.
어떻게 만들어 왔는지는 `docs/wiki/`에 적는다. 모델, 전투, 조작을 만들기 전에 `docs/wiki/craft.md`(앞선 게임에서 배운 것)를 읽는다.
일을 마치면 같은 커밋에서 진행 상황, 시행착오, 결정을 고친다.

## 지켜야 할 것

- 사용자에게는 한국어로 답한다. 제작은 사용자가 "시작"이라고 할 때 들어간다. 그 전에는 구상과 검토만 한다.
- 참고작(레디 오어 낫)은 장르와 구조만 참고한다. 이름, 맵, 그림, 소리, 임무, 대사는 전부 새로 만든다. 무기와 장비는 실제 제품명과 상표를 쓴다(개인과 지인용, 사용자가 정함). 도시와 경찰은 가상이고, 실제 기관의 이름과 문장은 쓰지 않는다.
- 한국적 요소를 억지로 넣지 않는다.
- 3D 모델은 Blockbench로, 이펙트와 무늬는 pixelfx로 만든다.
- 그림이나 동작을 고치면 반드시 렌더해서 직접 본다. 동작은 이어지는 여러 장으로 본다.
- 녹음된 소리의 원본은 비공개 저장소 `blockbreach-sounds`에 둔다. 작업 전에 이 저장소 옆에 받는다(`../blockbreach-sounds`). 일레븐랩스 약관상 소리 파일을 따로 나눠 주면 안 되니 이 저장소에는 올리지 않는다. 없이 빌드하면 만든 소리가 나고, `npm run pages`는 멈춘다.
- 이 저장소는 공개다. 열쇠, 비밀번호, 메일 주소, 서버 프로젝트 이름을 적지 않는다.

## 명령

```
npm run dev            # 개발 서버
npm run build          # 타입 검사 + 빌드. 결과는 dist/index.html 한 파일이고, 두 번 누르면 열린다
npm test               # 맵의 겹침, 길, 뛰어넘기, 관통과 문, 맞는 상자와 방호, 인질극, 근접 공격, 쓰러진 몸, 들어 옮기기, 걸음, 감전과 오인 사격, 면갑과 줄과 야광봉, 장전, 부품, 파지와 AI 버릇, 스스로 하는 팀원과 입은 것, 자동 화질, 가스, 비살상, 진입 도구, 새 총, 모텔과 레펠, 맡기는 일과 함정, 단서, 함께하기, 본부에서 서로 보기, 구급 키트, 냉동 창고, 사다리, 들리는 길, 긴장과 시작 자리, 문 너머에 손대기와 문짝에 끼기, 쏘기와 걸음의 손맛, 배율경과 탄창과 개머리판, 1인칭 팔의 길이와 손목, 설치물 마구 다루기, 정찰 카메라, 클립과 3점사와 두 탄창관, 기록, 지하 훈련장과 서로 쏘기, 적의 꾀와 팀원의 눈치, 진압 모드, 조작 키, 금융 센터, 추가 장비(연막, 다발 섬광탄, 드론, 판과 방패, 적의 장비), 염색공장(증기와 불, 환풍기, 건너오는 일당), 기관총과 수류탄과 적의 산탄총, 총열 밑의 무기와 불붙는 탄과 도끼, 아무 입력 시험
npm run model -- m4a1  # Blockbench로 모델을 조립해 뽑는다 (이름이 없으면 전부). 소품의 충돌 상자도 함께 나온다
npm run grasp          # 총 모델이나 쥐는 자리를 고친 뒤 손가락을 다시 셈한다 (render/grasps.json)
npm run bake           # 맵, 등, 소품의 자리를 고친 뒤 빛을 다시 굽는다 (이름을 주면 그 맵만)
npm run shot -- house 이름 "x,y,z,방향,위아래,코드"   # 빌드한 게임을 찍는다 (records/shots)
npm run play -- 10 1   # 봇이 임무를 끝까지 해 본다 (판 수, 첫 씨앗). 규칙이나 난이도를 고치면 돌린다
npx tsx tools/raid.ts 10 1 front  # 모텔을 하는 봇 (판 수, 첫 씨앗, front 또는 roof). 둘 다 앞에 LEVEL=easy|normal|hard와 MODE=crush(진압)를 붙일 수 있다. 창고는 MAP=cold, 금융 센터는 MAP=bank npx tsx tools/play.ts 10 1 (FROM=roof), 염색공장은 MAP=dye (FROM=dock 또는 drain)
npm run sound          # 소리의 크기를 잰다. 소리를 고친 뒤 -- fit을 붙이면 곱할 값(MIX)을 셈해 준다
npx tsx tools/voices.ts  # 목소리마다의 영어 대본을 적는다. 대사를 고치면 blockbreach-sounds의 README대로 다시 만든다
npm run e2e            # 빌드한 게임을 진짜로 눌러 본다. 소리 크기의 차례와 아래의 stress도 본다
npm run lan            # 두 창을 진짜로 이어 함께하기를 눌러 본다 (빌드한 뒤, 1분). 앞에 REAL=1을 붙이면 흉내 대신 진짜 중계 서버로 잇는다
node tools/photos.mjs  # 브리핑의 현장 사진과 얼굴을 다시 찍는다 (빌드한 뒤. 맵이나 사람 모델을 크게 고쳤을 때)
npm run pages          # 빌드한 게임을 GitHub Pages에 올린다 (누구나 볼 수 있다. 사용자가 시킨 일을 마치고 시험을 통과하면 여기에 올린다. 아티팩트에는 더 올리지 않는다). 설치 정보(tools/app/)는 여기서 붙는다. 올리지 않고 만들어만 보려면 bash tools/pages.sh 폴더. 이 판은 조각으로 나뉘어 소리와 목소리를 뒤에서 받는다
node tools/sitetest.mjs 새폴더   # Pages의 판을 만들어 끊김, 인터넷 없이 켜기, 새 판으로 바꾸기를 시험한다 (받는 길을 고치면)
npx tsx tools/overlap.ts   # 놓인 소품끼리 파고든 곳. 소품을 옮기면 본다
TOOL=raid npx tsx tools/audit.ts 2 200 front   # 봇이 노는 동안 튀는 뼈, 벽 속의 총구와 머리, 겹친 몸을 센다 (TOOL=play는 주택). 동작이나 충돌을 고치면 돌린다
node tools/holes.mjs cold 600 1  # 방을 솎아 그리느라 사라진 것과 뚫려 보이는 곳을 센다 (맵, 장수, 씨앗). 맵이나 level.ts를 고치면 돌린다
node tools/dig.mjs "p90|wet" "m590m|ads"  # 장전하는 내내 손과 탄창이 총 속으로 들어간 깊이를 잰다 (wet, dry, ads, hip). rig.ts를 고치면 돌린다
npm run stress         # 두 맵에서 아무 키나 눌러 보고, 장비 창을 마구 누르고, 문의 방법 창과 진입 도구와 깜박이는 면을 본다 (1분). 모텔과 창고는 `node tools/stress.mjs 3000 motel`(또는 `cold`, `bank`, `dye`)
node tools/studio.mjs 이름 "m4a1:0.12,0.12"        # 모델을 게임 셰이더로 찍는다 (방향, 위아래, 배율)
node tools/grip.mjs 이름 m4a1 "eye;" "1.2,0.3,0.45;"  # 1인칭 손과 총. eye는 눈의 자리, 숫자는 돌려 보기
```

## 구조

```
src/sim/    규칙 (화면, 시계, Math.random 없음). world.ts 한 틱과 사격과 피해, arms.ts 총과 방어구의 수치, parts.ts 총의 부품, space.ts 충돌과 문과 빛살과 뛰어넘기(leap), nav.ts 길 찾기, suspects.ts 용의자, plot.ts 적의 꾀(찾아 나서기, 모이기, 물러나기, 밝기에 따른 눈), hostage.ts 인질극, ragdoll.ts 쓰러진 몸, haul.ts 들어 옮기기, shock.ts 감전, bola.ts 줄 발사기, friend.ts 오인 사격, gas.ts 최루 가스와 연막, frag.ts 세열 수류탄, burn.ts 몸에 붙은 불, drone.ts 실내 드론, tools.ts 방패와 문 여는 도구와 쐐기와 로봇, nerve.ts 긴장과 조준의 떨림, medic.ts 구급 키트, ladder.ts 접이식 사다리, cold.ts 냉동 창고의 배역, bank.ts 금융 센터의 배역과 금고의 일당, dye.ts 염색공장의 배역과 건너오는 일당, fumes.ts 인화성 증기와 환풍기와 불, crush.ts 진압 모드의 배역(항복은 world.yieldTo에서 막는다), squad.ts 팀원과 명령, wits.ts 팀원이 스스로 하는 일, civs.ts 민간인, deal.ts 모텔 총기 거래(숙박부, 증거, 일당의 새 행동), rope.ts 레펠, habits.ts 난이도와 평소의 버릇과 엄폐, duty.ts 팀원에게 맡기는 일과 함정과 숨기, clues.ts 단서, cam.ts 정찰 카메라(문 밑의 판과 봉), talk.ts 대사와 무전의 글, banter.ts 벌어진 일을 보고 하는 말, dispatch.ts 본부의 무전, cast.ts 배역, lasts.ts 더빙의 길이, drill.ts 지하 훈련장(쏠 수 있는 곳, 맞은 셈, 다시 일어나기), score.ts 평가
src/maps/   맵. house.ts 2층 주택, motel.ts 3층 모텔과 옥상, cold.ts 냉동 창고, bank.ts 금융 센터(낮), dye.ts 염색공장 단지(새벽, 시작 자리 셋), hq.ts 본부, drill.ts 본부 지하의 훈련장, unlit.ts 밤의 밝기와 꺼 둔 방, missions.ts 임무의 글과 시작 자리, solid.ts 덩어리에서 방을 파내 면과 충돌을 함께 뽑는다
src/art/    모델(model/*.ts → .bbmodel, .gltf. people.ts 사람, home.ts 가구, small.ts 작은 소품, city.ts 문과 차, stuff.ts 칠, drinks.ts 마실 것, motel.ts 모텔의 소품, cold.ts 창고의 소품, bank.ts 은행의 소품, dye.ts 염색공장의 소품, clues.ts 단서), 총 guns.ts와 arsenal.ts와 modern.ts와 icons.ts와 later.ts, 추가 장비 extra.ts, 기관총과 적의 총 heavy.ts, 총열 밑의 무기와 도끼와 삼단봉 under.ts, 장비와 손 gear.ts, 진입 도구 entry.ts, 총의 도구 gunkit.ts, 게임이 읽는 .pack은 pack.ts, 벽과 바닥의 무늬 surfaces.ts, pixelfx 이펙트 fx.ts
src/render/ 그리기. material.ts 셰이더, level.ts 맵, stage.ts 장면과 이펙트, fx.ts 탄피와 파편과 연기, pose.ts 사람의 동작, view.ts 1인칭 손과 총, rig.ts 쥐는 자리와 재장전, grasp.ts 손가락 셈, night.ts 투시경, outside.ts 바깥의 경광등과 비와 먼지와 구급대, wet.ts 흘린 물, wear.ts 입은 방어구와 주머니, plate.ts 방패, rope.ts 레펠 줄, shock.ts 테이저의 전선과 불꽃, bola.ts 날아가고 감긴 줄, heat.ts 열화상, gas.ts 가스, fumes.ts 인화성 증기와 불길, hands.ts 손가락, lens.ts 배율 조준경, canteen.ts 정수기와 자판기, fit.ts 부품을 단 총의 자리들, bottle.ts 페트병, lightmap.ts 구운 빛의 자리표, pace.ts 자동 화질, grade.ts 화질의 단계와 항목, shade.ts 손전등 그림자, bench.ts 장비 창의 3D 작업대, street.ts 차 안에서 보이는 밤거리, monitor.ts 손에 든 화면(정찰 카메라)
src/net/    함께하기. meet.ts 네 자리 코드(PeerJS), wire.ts 통로와 긴 코드, codec.ts 세계를 글로, host.ts 방장, guest.ts 손님, hall.ts 본부에서 서로 보기와 훈련장에서 서로 쏘기
src/ui/     화면 정보 hud.ts, 창 screens.ts, 장비 창 armory.ts, 소리 sound.ts(녹음은 takes.ts), 들리는 길과 울림 hear.ts, 차 안 장면 ride.ts, 전체 화면과 비율과 프레임 제한 screen.ts, 영어 대본 script.ts, 설정 settings.ts, 지난 출동 records.ts, 조작 키 keys.ts, 함께하기 창 party.ts, 앱 설치와 새 판 app.ts
tools/app/  Pages의 판에만 붙는 것. boot.js 받기 화면과 조각 받기, sw.js 인터넷 없이 켜기
```

- 벽과 바닥은 방을 파내어 만든다. 벽을 상자로 덧대지 않는다 (겹친 면이 깜박인다). 더할 것은 `extras`에 적는다.
- 소품을 옮기면 `npm test`가 벽, 다른 소품, 문 앞과 겹치는지 알려 준다. 그다음 `npm run bake`.
- 문이나 바닥에 놓아두는 장비를 만들거나 고치면 `tests/placed.test.ts`에 지켜야 할 것을 더하고 돌린다.
- 세계를 바꾸는 함수를 새로 만들면 맨 앞에서 `w.link`를 보고 방장에게 부탁하게 하고, `net/host.ts`의 `DO`에 적는다. 사람이 조종하는 몸은 `a === w.me`가 아니라 `a.man`으로 가린다.
- 임무에서만 되던 일을 만들거나 고치면 훈련장에서도 되어야 하는지 보고 `w.mission` 대신 `w.live`를 쓴다. 본부에서는 남의 몸을 바꾸지 않고 `harm`으로 알린다.
- 적에게 새 총을 주면 나도 고를 수 있게 한다(수치, 쥐는 자리, 장전, 장비 창의 글). 무기를 모드로 묶지 않는다.
- 총을 볼 때: 지금 쏘는 무기는 `w.gunOf`, 손에 든 총(그리기, 라이트, 배율)은 `w.heldOf`. 총열 밑의 무기를 쓰면 둘이 다르다.
- 총의 부품은 그 총에 실제로 달 수 있는 것만 둔다. 다른 부품이 있어야 달 수 있으면 `needs`에 적는다.
- 사람이나 물건에 손을 대는 일을 새로 만들면 `w.handy`나 `w.sp.walled`로 벽과 문 너머가 아닌지 본다.
