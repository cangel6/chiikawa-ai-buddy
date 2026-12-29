# chiikawa-ai-buddy

작은 데스크톱 버디와 카드 도감입니다. Windows와 macOS에서 실행할 수 있으며, 앱 화면은 AI 코딩 도구와 별도로 동작합니다. Codex와 Claude Code의 작업 상태와 토큰을 플러그인으로 연결할 수 있습니다.

## 설치 파일 받기

배포 파일은 [GitHub Releases](https://github.com/cangel6/chiikawa-ai-buddy/releases)에서 제공합니다. 첫 배포 전에는 Releases에 파일이 표시되지 않을 수 있습니다.

### Windows

1. Releases에서 `chiikawa-buddy Setup` 설치 프로그램 또는 ZIP 파일을 받습니다.
2. 설치 프로그램을 실행하거나 ZIP 압축을 풉니다.
3. 설치 후 `chiikawa-buddy`를 실행합니다. ZIP을 받았다면 압축을 푼 폴더의 `chiikawa-buddy.exe`를 실행합니다.

### macOS

1. Releases에서 macOS용 DMG 또는 ZIP 파일을 받습니다.
2. DMG를 열고 앱을 응용 프로그램 폴더로 옮깁니다. ZIP 파일은 압축을 푼 뒤 앱을 응용 프로그램 폴더에 둡니다.
3. `chiikawa-buddy`를 실행합니다.

## 토큰 집계 연결

배포용 앱과 이미 사용 중인 Codex 또는 Claude Code로 연결할 수 있습니다. 버디는 앱에 내장된 런타임으로 훅을 실행합니다.

1. 버디 캐릭터를 우클릭하고 **훅 연결**에서 **Codex 연결** 또는 **Claude Code 연결**을 선택합니다.
2. 연결을 확인한 뒤 해당 도구를 다시 열고 새 세션을 시작합니다. Codex는 **설정 → Hooks** 또는 `/hooks`에서 `chiikawa-buddy 앱 연결` 훅을 검토하고 신뢰합니다.
3. 요청을 보내면 버디가 작업 상태로 바뀌고, 응답이 끝나면 도감에서 토큰 진행도를 확인할 수 있습니다.

이미 같은 도구에 버디 플러그인을 등록했다면, 두 훅이 동시에 실행되지 않도록 기존 버디 플러그인을 비활성화해 주세요. 앱을 다른 위치로 옮긴 뒤에는 메뉴에서 다시 연결할 수 있습니다. 연결을 중단하려면 **훅 연결**의 도구별 **연결 해제**를 선택합니다.

Codex와 Claude Code의 토큰은 같은 카드 진행도에 합산되며, Claude Code의 캐시 읽기 토큰은 집계에서 제외합니다.

## 소스에서 실행하기

Node.js 24 이상과 npm이 필요합니다.

```sh
npm ci
npm start
```

현재 운영체제용 설치 파일과 ZIP을 만들려면 다음을 실행합니다. Windows 빌드는 Windows에서, macOS 빌드는 macOS에서 실행합니다.

```sh
npm run package
```

빌드 파일은 `dist/`에 생성됩니다. `dist/`는 Git에 포함되지 않습니다.

## 데이터와 개인정보

진행 기록은 앱 전용 SQLite 데이터베이스에 저장됩니다.

- Windows: `%LOCALAPPDATA%\chiikawa-buddy\progress.sqlite`
- macOS: `~/Library/Application Support/chiikawa-buddy/progress.sqlite`

토큰 집계를 위해 훅은 토큰 수, 요청 식별자, 작업 상태와 세션 식별자를 처리합니다. Claude Code 훅은 로컬 세션 기록의 응답 식별자와 사용량을 확인합니다. 버디는 대화 내용이나 트랜스크립트를 복사하거나 저장하지 않습니다.

## 이미지 출처

도감 이미지의 출처와 정리 내역은 [`plugins/chiikawa-buddy/assets/credits.csv`](plugins/chiikawa-buddy/assets/credits.csv)에 기록되어 있습니다. 캐릭터와 그림의 권리는 나가노 및 각 권리자에게 있습니다.
