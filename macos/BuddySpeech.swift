import AppKit

enum BuddyActivity: String, Decodable {
    case idle
    case working
    case done
}

@MainActor
final class BuddySpeech {
    private var panel: NSPanel?
    private var hideTask: Task<Void, Never>?
    private var previousLine: String?

    func show(from lines: [String], beside pet: NSWindow) {
        let line = lines.filter { $0 != previousLine }.randomElement() ?? lines.first
        guard let screen = pet.screen, let line else { return }
        hide()
        previousLine = line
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
