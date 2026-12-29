import AppKit

enum BuddyActivity: String, Decodable {
    case idle
    case working
    case done
}

private struct Dialogue {
    let greeting: String
    let working: [String]
}

private let dialogue: [String: Dialogue] = [
    "치이카와": .init(greeting: "와…!", working: ["훗…!", "아…!", "야아!", "응…"]),
    "하치와레": .init(greeting: "앗, 이거…!", working: ["어떻게든 돼라~!", "앗, 이거…!", "두근두근…!"]),
    "우사기": .init(greeting: "야하!", working: ["우라라라!", "푸루루루…", "하아?", "야하!"]),
    "모몽가": .init(greeting: "호오오…?", working: ["어디 보자아…", "호오오…?", "귀엽죠오?"]),
    "쿠리만쥬": .init(greeting: "홀짝…", working: ["홀짝…", "크으으…", "하아ー…"]),
    "랏코": .init(greeting: "가볍게 몸을 풀고…", working: ["흔적을 살피는 중", "자세를 바로잡는 중", "끝나면 파르페 한 잔…"]),
    "시사": .init(greeting: "샤부님이라면 어떻게 하실까?", working: ["오늘도 열심히 알바 중", "면을 탁탁", "주문 나왔습니다!"]),
    "카니": .init(greeting: "책 너머로 빼꼼", working: ["책장 사이를 뒤적뒤적", "책갈피를 만지작", "쪽지에 꾹꾹"]),
    "오데": .init(greeting: "오데…", working: ["오데…", "한 글자씩… 꾹… 꾹…", "조심조심…"]),
    "고블린": .init(greeting: "수군수군…", working: ["수군수군…", "열쇠 짤랑… 짤랑…", "끄덕끄덕"]),
    "카부토무시": .init(greeting: "파닥파닥", working: ["파닥파닥", "뽈뽈뽈", "톡톡"]),
    "세이렌": .init(greeting: "으음… ♪", working: ["으음… ♪", "라라라… ♪", "한 소절 더 ♪"])
]

struct BuddyLines {
    private var previous: String?

    mutating func next(character: String, isWorking: Bool) -> String {
        let name = character.split(separator: " ").last.map(String.init) ?? character
        let lines = dialogue[name == "고서점" ? "카니" : name]
        guard isWorking else { return lines?.greeting ?? "…" }
        let pool = lines?.working ?? ["사각사각…", "꼼지락…", "두근두근…"]
        let line = pool.filter { $0 != previous }.randomElement() ?? pool[0]
        previous = line
        return line
    }
}

@MainActor
final class BuddySpeech {
    private var panel: NSPanel?
    private var hideTask: Task<Void, Never>?
    private var lines = BuddyLines()

    func show(character: String, activity: BuddyActivity, beside pet: NSWindow) {
        guard let screen = pet.screen else { return }
        hide()
        let line = lines.next(character: character, isWorking: activity == .working)
        let label = NSTextField(labelWithString: line)
        label.font = .systemFont(ofSize: 13, weight: .semibold)
        label.textColor = NSColor(calibratedRed: 0.24, green: 0.16, blue: 0.21, alpha: 1)
        label.alignment = .center
        let width = ceil(label.fittingSize.width) + 24
        let height: CGFloat = 38
        let gap: CGFloat = 6
        let visible = screen.visibleFrame
        let x = max(visible.minX + 4, min(pet.frame.midX - width / 2, visible.maxX - width - 4))
        let above = pet.frame.maxY + gap + height <= visible.maxY
        let y = above ? pet.frame.maxY + gap : pet.frame.minY - gap - height
        let tail = min(width - 14, max(14, pet.frame.midX - x))
        let frame = NSRect(x: x, y: y, width: width, height: height)
        let bubble = NSPanel(
            contentRect: frame,
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        bubble.title = "버디 말풍선"
        bubble.isOpaque = false
        bubble.backgroundColor = .clear
        bubble.hasShadow = true
        bubble.ignoresMouseEvents = true
        bubble.hidesOnDeactivate = false
        bubble.level = pet.level
        bubble.collectionBehavior = pet.collectionBehavior
        bubble.contentView = BubbleView(size: frame.size, label: label, tail: tail, above: above)
        pet.addChildWindow(bubble, ordered: .above)
        bubble.orderFrontRegardless()
        panel = bubble
        hideTask = Task { [weak self] in
            do {
                try await Task.sleep(for: .seconds(2.75))
            } catch {
                return
            }
            self?.hide()
        }
    }

    func hide() {
        hideTask?.cancel()
        hideTask = nil
        if let panel {
            panel.parent?.removeChildWindow(panel)
            panel.orderOut(nil)
            self.panel = nil
        }
    }
}

@MainActor
private final class BubbleView: NSView {
    private let tail: CGFloat
    private let above: Bool
    private var body: NSRect {
        NSRect(x: 0, y: above ? 7 : 0, width: bounds.width, height: bounds.height - 7)
    }

    init(size: NSSize, label: NSTextField, tail: CGFloat, above: Bool) {
        self.tail = tail
        self.above = above
        super.init(frame: NSRect(origin: .zero, size: size))
        label.frame = NSRect(x: 12, y: body.midY - label.fittingSize.height / 2,
                             width: size.width - 24, height: label.fittingSize.height)
        addSubview(label)
    }

    required init?(coder: NSCoder) { nil }

    override func draw(_ dirtyRect: NSRect) {
        NSColor(calibratedRed: 1, green: 0.98, blue: 0.94, alpha: 1).setFill()
        NSBezierPath(roundedRect: body, xRadius: 12, yRadius: 12).fill()
        let triangle = NSBezierPath()
        let base = above ? body.minY + 1 : body.maxY - 1
        triangle.move(to: NSPoint(x: tail - 6, y: base))
        triangle.line(to: NSPoint(x: tail + 6, y: base))
        triangle.line(to: NSPoint(x: tail, y: above ? bounds.minY : bounds.maxY))
        triangle.close()
        triangle.fill()
    }
}
