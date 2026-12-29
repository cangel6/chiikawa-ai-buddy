# chiikawa-ai-buddy

Codex와 Claude Code의 작업 상태를 보여 주는 데스크톱 버디입니다. 토큰을 모아 카드를 뽑고 도감을 채울 수 있습니다.

## 설치

내 운영체제에 맞는 파일을 [다운로드 페이지](https://github.com/cangel6/chiikawa-ai-buddy/releases)에서 받으세요.

### Windows (x64)

- 설치하려면 `chiikawa-buddy Setup` 설치 프로그램(`.exe`)을 실행합니다.
- ZIP을 받았다면 압축을 풀고 `chiikawa-buddy.exe`를 실행합니다.

### macOS (Apple Silicon)

macOS용 ZIP의 압축을 풀고 `chiikawa-buddy.app`을 응용 프로그램 폴더로 옮겨 실행합니다.

Homebrew를 사용하신다면 터미널에서 다음 명령으로 설치할 수 있습니다.

```sh
brew tap cangel6/chiikawa-ai-buddy https://github.com/cangel6/chiikawa-ai-buddy.git
brew install --cask cangel6/chiikawa-ai-buddy/chiikawa-buddy
```

## 사용법

### Codex·Claude Code 연결

1. 버디를 우클릭하고 **훅 연결**에서 **Codex 연결** 또는 **Claude Code 연결**을 선택합니다.
2. 사용하시는 도구를 다시 열고 새 세션을 시작합니다. Codex는 **설정 → Hooks** 또는 `/hooks`에서 `chiikawa-buddy 앱 연결` 훅을 검토하고 신뢰해야 합니다.
3. 요청을 보내면 버디가 작업 상태를 표시합니다. 응답이 끝나면 버디를 클릭해 토큰 진행도를 확인할 수 있습니다.

이미 버디 플러그인을 설치하셨다면 중복 집계를 막기 위해 기존 플러그인을 비활성화해 주세요. 연결을 끊으려면 **훅 연결**에서 해당 도구의 **연결 해제**를 선택합니다.

### 카드 모으기

버디를 클릭하면 도감이 열립니다. **카드 뽑기**가 활성화되면 카드를 뽑을 수 있고, 도감에서 보유한 카드를 클릭하면 화면에 띄울 버디가 바뀝니다. 버디를 드래그해 위치를 옮길 수 있습니다.

### 앱 업데이트

버디를 우클릭하고 **업데이트 확인**을 선택합니다. 새 버전이 있으면 **업데이트 실행**을 누르세요. Homebrew 설치본은 업데이트 후 앱이 다시 열리고, ZIP 또는 Windows 설치 프로그램으로 설치한 경우 새 버전의 다운로드 페이지가 열립니다.

캐릭터와 그림의 권리는 나가노 및 각 권리자에게 있습니다. [도감 이미지 출처](plugins/chiikawa-buddy/assets/credits.csv)
