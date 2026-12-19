# 벽바둑2

두 사람이 각자 폰으로 같은 링크에 들어와 번갈아 두는 2인용 벽바둑2. 규칙은 [RULES.md](RULES.md).
설치·빌드 없이 HTML/CSS/JS 파일만으로 동작한다.

## 플레이 방법
1. 먼저 링크에 들어온 사람이 방장이 되어 내 색을 고른다 (파랑이 선공).
2. 두 번째로 들어온 사람은 자동으로 연결되고 남은 색을 맡는다. 세 번째 사람은 들어올 수 없다.
3. 두 사람이 모두 접속해 있어야 둘 수 있다. 새로고침하거나 잠깐 끊겨도 다시 들어오면 이어서 둔다.
4. 여러 판을 따로 열려면 링크 끝에 `?room=이름`을 붙인다 (예: `.../wall-go/?room=abc`).

연결에는 [PeerJS](https://peerjs.com)의 무료 공개 서버를 쓴다 (서로를 찾는 데만 쓰고, 게임 데이터는 폰끼리 직접 주고받는다).
일부 회사·학교 Wi‑Fi나 통신사 망에서는 직접 연결이 막혀 접속이 안 될 수 있다.

## 파일
| 파일 | 역할 |
|---|---|
| `js/rules.js` | 게임 규칙 (화면과 무관한 순수 함수) |
| `js/ui.js` | 판·패널 그리기, 터치 입력 |
| `js/main.js` | 화면 전환, 두 폰의 상태 맞추기 |
| `js/net.js` | 두 폰 연결 (PeerJS) |
| `tests/tests.html` | 규칙 테스트 (브라우저에서 열기) |

## 내 컴퓨터에서 실행
ES 모듈은 `file://`로 열면 동작하지 않으므로 간단한 서버로 연다.
```
python3 -m http.server 8000
```
- 게임: http://localhost:8000
- 테스트: http://localhost:8000/tests/tests.html
- 두 사람 테스트: 브라우저 두 개(또는 일반 창 + 시크릿 창)로 같은 주소를 연다

## 링크로 배포 (GitHub Pages, 무료)
1. GitHub에서 새 저장소 `wall-go`를 만든다 (Public).
2. 이 폴더에서:
   ```
   git remote add origin https://github.com/<아이디>/wall-go.git
   git push -u origin main
   ```
3. 저장소 **Settings → Pages → Build and deployment**에서 Source를 `Deploy from a branch`,
   Branch를 `main` / `/ (root)`로 저장한다.
4. 1~2분 뒤 `https://<아이디>.github.io/wall-go/` 링크로 접속할 수 있다.

## 규칙 해석 메모
- 동점일 때 "가장 큰 구역" 비교에서, 섞인 구역에서 얻은 1점은 크기 1짜리 구역으로 본다.
- 게임 중 패널의 "확보 n칸"은 내 말만 남은(더 이상 바뀌지 않는) 구역의 칸 수 합이다.
