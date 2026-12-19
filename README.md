# 벽바둑2

폰 하나를 둘 사이에 놓고 번갈아 두는 2인용 벽바둑2. 규칙은 [RULES.md](RULES.md).
설치·빌드 없이 HTML/CSS/JS 파일만으로 동작한다.

## 파일
| 파일 | 역할 |
|---|---|
| `js/rules.js` | 게임 규칙 (화면과 무관한 순수 함수) |
| `js/ui.js` | 판·패널 그리기, 터치 입력 |
| `js/main.js` | 화면 전환, 상태 보관 |
| `tests/tests.html` | 규칙 테스트 (브라우저에서 열기) |

## 내 컴퓨터에서 실행
ES 모듈은 `file://`로 열면 동작하지 않으므로 간단한 서버로 연다.
```
python3 -m http.server 8000
```
- 게임: http://localhost:8000
- 테스트: http://localhost:8000/tests/tests.html
- 같은 Wi‑Fi의 폰: `http://<컴퓨터 IP>:8000`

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
