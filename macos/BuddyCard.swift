import AppKit
import WebKit

private struct Card: Decodable {
    let id: String
    let name: String
    let asset: String
}

private struct Progress: Decodable {
    let picked: String
    let status: BuddyActivity
    let speechLines: [String]
}

@MainActor
private final class BuddyView: NSView {
    var image: NSImage? { didSet { needsDisplay = true } }
    var activity: NSColor? { didSet { needsDisplay = true } }
    var openCollection: (() -> Void)?
    var savePosition: ((NSPoint) -> Void)?
    private var dragStart = NSPoint.zero
    private var windowStart = NSPoint.zero
    private var dragged = false

    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

    override func draw(_ dirtyRect: NSRect) {
        let art = bounds.insetBy(dx: 2, dy: 2)
        image?.draw(in: art)
        if let activity {
            let dot = NSRect(x: bounds.maxX - 17, y: 8, width: 9, height: 9)
            NSColor.white.setFill()
            NSBezierPath(ovalIn: dot.insetBy(dx: -1.5, dy: -1.5)).fill()
            activity.setFill()
            NSBezierPath(ovalIn: dot).fill()
        }
    }

    override func accessibilityPerformPress() -> Bool {
        openCollection?()
        return true
    }

    override func mouseDown(with event: NSEvent) {
        dragStart = NSEvent.mouseLocation
        windowStart = window?.frame.origin ?? .zero
        dragged = false
    }

    override func mouseDragged(with event: NSEvent) {
        let pointer = NSEvent.mouseLocation
        let dx = pointer.x - dragStart.x
        let dy = pointer.y - dragStart.y
        if abs(dx) + abs(dy) >= 4 { dragged = true }
        guard dragged else { return }
        window?.setFrameOrigin(NSPoint(x: windowStart.x + dx, y: windowStart.y + dy))
    }

    override func mouseUp(with event: NSEvent) {
        if dragged, let window {
            savePosition?(window.frame.origin)
        } else {
            openCollection?()
        }
    }
}

@MainActor
private final class BuddyApp: NSObject, NSApplicationDelegate {
    private let petSize = NSSize(width: 120, height: 120)
    private let resources = Bundle.main.resourceURL!
    private var pet: NSPanel!
    private var petView: BuddyView!
    private var collection: NSWindow?
    private var collectionView: WKWebView?
    private var server: Process?
    private var endpoint: URL?
    private var cards: [Card] = []
    private var displayedCard: String?
    private var refreshTimer: Timer?
    private var refreshing = false
    private var openingCollection = false
    private var startupError: String?
    private let speech = BuddySpeech()
    private var speechLines: [String] = []
    private var activity = BuddyActivity.idle
    private var speechLoop: Task<Void, Never>?

    func applicationDidFinishLaunching(_ notification: Notification) {
        showPet()
        startServer()
        refreshTimer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in
            Task { @MainActor in await self?.refresh() }
        }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        pet.orderFrontRegardless()
        return true
    }

    func applicationWillTerminate(_ notification: Notification) {
        refreshTimer?.invalidate()
        speechLoop?.cancel()
        speech.hide()
        if let server, server.isRunning { server.terminate() }
    }

    private func showPet() {
        let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 900, height: 550)
        let defaultOrigin = NSPoint(x: screen.maxX - petSize.width - 24, y: screen.minY + 32)
        let prefs = UserDefaults.standard
        let saved = prefs.string(forKey: "PetOrigin").map(NSPointFromString)
        let origin = saved.flatMap { point in
            NSScreen.screens.contains { $0.visibleFrame.contains(NSRect(origin: point, size: petSize)) } ? point : nil
        } ?? defaultOrigin
        pet = NSPanel(
            contentRect: NSRect(origin: origin, size: petSize),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        pet.title = "치이카와 버디"
        pet.isOpaque = false
        pet.backgroundColor = .clear
        pet.hasShadow = false
        pet.isFloatingPanel = true
        pet.level = .floating
        pet.hidesOnDeactivate = false
        pet.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]

        let view = BuddyView(frame: NSRect(origin: .zero, size: petSize))
        view.image = cardImage(asset: "001.png")
        view.toolTip = "치이카와 버디 · 클릭하여 도감 열기"
        view.setAccessibilityElement(true)
        view.setAccessibilityRole(.button)
        view.setAccessibilityLabel("치이카와 버디")
        view.setAccessibilityHelp("클릭하여 도감을 엽니다. 드래그하여 버디를 옮길 수 있습니다.")
        view.openCollection = { [weak self] in self?.openCollection() }
        view.savePosition = { prefs.set(NSStringFromPoint($0), forKey: "PetOrigin") }
        let menu = NSMenu()
        menu.addItem(withTitle: "버디 카드 열기", action: #selector(openCollection), keyEquivalent: "").target = self
        menu.addItem(withTitle: "한마디 보기", action: #selector(showLine), keyEquivalent: "").target = self
        menu.addItem(.separator())
        menu.addItem(withTitle: "버디 종료", action: #selector(quit), keyEquivalent: "").target = self
        view.menu = menu
        petView = view
        pet.contentView = view
        pet.orderFrontRegardless()
    }

    private func startServer() {
        guard server == nil else { return }
        startupError = nil
        var environment = ProcessInfo.processInfo.environment
        let search = (environment["PATH"] ?? "").split(separator: ":").map(String.init)
            + ["/opt/homebrew/bin", "/usr/local/bin"]
        guard let node = search.map({ URL(fileURLWithPath: $0).appendingPathComponent("node") })
            .first(where: { FileManager.default.isExecutableFile(atPath: $0.path) }) else {
            startupError = "Node.js 24 이상을 설치한 뒤 버디 카드를 다시 열어 주세요."
            showStartupErrorIfNeeded()
            return
        }
        let process = Process()
        let output = Pipe()
        process.executableURL = node
        process.arguments = ["--disable-warning=ExperimentalWarning", resources.appendingPathComponent("web/server.mjs").path]
        environment["BUDDY_CARD_PORT"] = "0"
        process.environment = environment
        process.standardOutput = output
        process.standardError = output
        do {
            try process.run()
            server = process
        } catch {
            startupError = error.localizedDescription
            showStartupErrorIfNeeded()
            return
        }

        DispatchQueue.global(qos: .utility).async { [weak self] in
            var buffer = Data()
            for _ in 0..<32 {
                let chunk = output.fileHandleForReading.availableData
                if chunk.isEmpty { break }
                buffer.append(chunk)
                let lines = String(decoding: buffer, as: UTF8.self).split(separator: "\n")
                if let line = lines.first(where: { $0.hasPrefix("버디 카드: http://127.0.0.1:") }),
                   buffer.last == 10,
                   let url = URL(string: line.dropFirst("버디 카드: ".count).trimmingCharacters(in: .whitespacesAndNewlines)) {
                    Task { @MainActor in
                        guard let self else { return }
                        self.endpoint = url
                        await self.refresh()
                        if self.openingCollection { self.openCollection() }
                    }
                    return
                }
            }
            let message = String(decoding: buffer, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
            Task { @MainActor in
                guard let self else { return }
                if process.isRunning { process.terminate() }
                self.server = nil
                self.startupError = message.isEmpty ? "버디 카드가 시작되지 않았습니다." : message
                self.showStartupErrorIfNeeded()
            }
        }
    }

    private func refresh() async {
        guard let endpoint, !refreshing else { return }
        refreshing = true
        defer { refreshing = false }
        let decoder = JSONDecoder()
        do {
            if cards.isEmpty {
                let (data, _) = try await URLSession.shared.data(from: endpoint.appendingPathComponent("api/cards"))
                cards = try decoder.decode([Card].self, from: data)
            }
            let (data, _) = try await URLSession.shared.data(from: endpoint.appendingPathComponent("api/state"))
            let state = try decoder.decode(Progress.self, from: data)
            if state.picked != displayedCard, let card = cards.first(where: { $0.id == state.picked }) {
                speech.hide()
                petView.image = cardImage(asset: card.asset)
                petView.toolTip = "\(card.name) · 클릭하여 도감 열기"
                petView.setAccessibilityLabel("\(card.name) 버디")
                displayedCard = card.id
            }
            speechLines = state.speechLines
            switch state.status {
            case .working: petView.activity = .systemOrange
            case .done: petView.activity = .systemGreen
            case .idle: petView.activity = nil
            }
            updateSpeech(for: state.status)
        } catch {
            petView.activity = nil
            updateSpeech(for: .idle)
            if let server, !server.isRunning {
                self.server = nil
                self.endpoint = nil
            }
        }
    }

    private func cardImage(asset: String) -> NSImage? {
        let thumbnail = resources.appendingPathComponent("assets/small").appendingPathComponent(asset)
        return NSImage(contentsOf: thumbnail)
    }

    private func updateSpeech(for status: BuddyActivity) {
        guard activity != status else { return }
        activity = status
        guard status == .working else {
            speechLoop?.cancel()
            speechLoop = nil
            speech.hide()
            return
        }
        showLine()
        speechLoop = Task { [weak self] in
            while !Task.isCancelled {
                do {
                    try await Task.sleep(for: .seconds(Double.random(in: 3...6)))
                } catch {
                    return
                }
                guard let self, !Task.isCancelled else { return }
                await self.refresh()
                guard !Task.isCancelled, self.activity == .working else { return }
                self.showLine()
            }
        }
    }

    @objc private func showLine() {
        speech.show(from: speechLines, beside: pet)
    }

    @objc private func openCollection() {
        speech.hide()
        guard let endpoint else {
            openingCollection = true
            if startupError != nil { showStartupErrorIfNeeded() } else { startServer() }
            return
        }
        openingCollection = false
        if collection == nil {
            let window = NSWindow(
                contentRect: NSRect(x: 0, y: 0, width: 460, height: 540),
                styleMask: [.titled, .closable, .resizable, .miniaturizable],
                backing: .buffered,
                defer: false
            )
            window.title = "버디 카드"
            window.isReleasedWhenClosed = false
            window.setContentSize(NSSize(width: 460, height: 540))
            window.minSize = NSSize(width: 300, height: 290)
            window.center()
            let web = WKWebView(frame: .zero)
            window.contentView = web
            collection = window
            collectionView = web
        }
        if collectionView?.url != endpoint { collectionView?.load(URLRequest(url: endpoint)) }
        NSApp.activate(ignoringOtherApps: true)
        collection?.makeKeyAndOrderFront(nil)
    }

    private func showStartupErrorIfNeeded() {
        guard openingCollection, let startupError else { return }
        openingCollection = false
        let alert = NSAlert()
        alert.messageText = "버디 카드 열기 실패"
        alert.informativeText = startupError
        NSApp.activate(ignoringOtherApps: true)
        alert.runModal()
        self.startupError = nil
    }

    @objc private func quit() { NSApp.terminate(nil) }
}

@main
struct BuddyCard {
    @MainActor static func main() {
        let app = NSApplication.shared
        let delegate = BuddyApp()
        app.setActivationPolicy(.accessory)
        app.delegate = delegate
        withExtendedLifetime(delegate) { app.run() }
    }
}
