# chiikawa-ai-buddy

작은 데스크톱 버디와 카드 도감입니다. Windows와 macOS에서 실행할 수 있으며, 앱 화면은 AI 코딩 도구와 별도로 동작합니다. 작업 상태와 토큰을 자동으로 연결하는 플러그인은 현재 Codex용입니다.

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

## Codex 토큰 집계 연결

카드 뽑기와 작업 토큰 집계를 사용하려면 Codex CLI가 설치되어 있어야 합니다. 저장소를 받은 뒤 프로젝트 폴더에서 다음 명령을 실행합니다.

### Windows PowerShell

```powershell
codex plugin marketplace add "$PWD"
codex plugin add chiikawa-buddy@chikawa-local
```

### macOS 또는 Linux

```sh
codex plugin marketplace add "$PWD"
codex plugin add chiikawa-buddy@chikawa-local
```

ChatGPT 데스크톱 앱을 다시 열고 **설정 → Hooks**에서 `chiikawa-buddy` 훅을 검토하고 신뢰합니다. 새 로컬 Codex 대화부터 작업 토큰이 집계됩니다.

## Claude Code에서 사용하기

데스크톱 버디 앱은 Claude Code를 사용할 때도 실행할 수 있습니다. 다만 Claude Code 세션의 작업 상태와 토큰을 자동 집계하는 훅은 아직 제공하지 않습니다. 위의 Codex 플러그인 명령은 Claude Code에 적용되지 않습니다.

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

토큰 집계를 위해 훅은 토큰 수, 요청 식별자, 작업 상태와 세션 식별자를 처리합니다. 대화 내용이나 트랜스크립트는 저장하지 않습니다.

## 이미지 출처

도감 이미지의 출처와 정리 내역은 [`plugins/chiikawa-buddy/assets/credits.csv`](plugins/chiikawa-buddy/assets/credits.csv)에 기록되어 있습니다. 캐릭터와 그림의 권리는 나가노 및 각 권리자에게 있습니다.
