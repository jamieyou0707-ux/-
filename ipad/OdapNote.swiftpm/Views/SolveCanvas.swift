import SwiftUI
import PencilKit

/// PencilKit 캔버스를 SwiftUI에서 쓰기 위한 래퍼.
/// 필기 데이터는 기준 폭(1000pt) 좌표로 저장해서, 가로/세로 회전이나 화면 분할로 폭이 바뀌어도
/// 사진과 필기가 어긋나지 않게 합니다.
struct SolveCanvas: UIViewRepresentable {
    let imageData: Data
    @Binding var drawingData: Data
    var allowsFingerDrawing: Bool

    final class Coordinator {
        var lastData: Data?
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> SolveCanvasContainer {
        let view = SolveCanvasContainer(image: UIImage(data: imageData))
        view.setDrawing(drawingData)
        context.coordinator.lastData = drawingData

        let binding = $drawingData
        let coordinator = context.coordinator
        view.onDrawingChange = { data in
            coordinator.lastData = data
            binding.wrappedValue = data
        }
        return view
    }

    func updateUIView(_ view: SolveCanvasContainer, context: Context) {
        view.canvas.drawingPolicy = allowsFingerDrawing ? .anyInput : .pencilOnly
        // "다시 풀기"처럼 바깥에서 필기를 바꾼 경우에만 캔버스를 다시 그립니다.
        if drawingData != context.coordinator.lastData {
            context.coordinator.lastData = drawingData
            view.setDrawing(drawingData)
        }
    }
}

final class SolveCanvasContainer: UIView, PKCanvasViewDelegate {
    /// 저장할 때 쓰는 기준 폭
    static let referenceWidth: CGFloat = 1000

    let canvas = PKCanvasView()
    private let imageView = UIImageView()
    private let toolPicker = PKToolPicker()

    var onDrawingChange: ((Data) -> Void)?

    private var currentWidth: CGFloat = 0
    private var referenceDrawing = PKDrawing()
    private var isApplyingDrawing = false

    init(image: UIImage?) {
        super.init(frame: .zero)
        backgroundColor = .systemBackground

        imageView.image = image
        imageView.contentMode = .scaleAspectFit

        canvas.backgroundColor = .clear
        canvas.isOpaque = false
        canvas.alwaysBounceVertical = true
        canvas.minimumZoomScale = 1
        canvas.maximumZoomScale = 1
        canvas.delegate = self
        // 사진을 캔버스 안쪽 맨 뒤에 넣어 필기와 함께 스크롤되게 합니다.
        canvas.insertSubview(imageView, at: 0)
        addSubview(canvas)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    func setDrawing(_ data: Data) {
        referenceDrawing = (try? PKDrawing(data: data)) ?? PKDrawing()
        applyDrawingForCurrentWidth()
    }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        if window != nil {
            toolPicker.addObserver(canvas)
            toolPicker.setVisible(true, forFirstResponder: canvas)
            canvas.becomeFirstResponder()
        } else {
            toolPicker.setVisible(false, forFirstResponder: canvas)
            toolPicker.removeObserver(canvas)
        }
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        canvas.frame = bounds
        let width = bounds.width
        guard width > 0 else { return }

        var imageHeight: CGFloat = 0
        if let size = imageView.image?.size, size.width > 0 {
            imageHeight = width * size.height / size.width
        }
        imageView.frame = CGRect(x: 0, y: 0, width: width, height: imageHeight)

        if width != currentWidth {
            currentWidth = width
            applyDrawingForCurrentWidth()
        }
        updateContentSize()
    }

    /// 사진 아래로 풀이를 쓸 여백을 두고, 필기가 길어지면 아래로 더 늘립니다.
    private func updateContentSize() {
        let inkBottom = canvas.drawing.strokes.isEmpty ? 0 : canvas.drawing.bounds.maxY
        let height = max(imageView.frame.maxY + bounds.height * 0.8,
                         inkBottom + bounds.height * 0.5,
                         bounds.height)
        canvas.contentSize = CGSize(width: bounds.width, height: height)
    }

    private func applyDrawingForCurrentWidth() {
        guard currentWidth > 0 else { return }
        let scale = currentWidth / Self.referenceWidth
        isApplyingDrawing = true
        canvas.drawing = referenceDrawing.transformed(using: CGAffineTransform(scaleX: scale, y: scale))
        isApplyingDrawing = false
    }

    func canvasViewDrawingDidChange(_ canvasView: PKCanvasView) {
        guard !isApplyingDrawing, currentWidth > 0 else { return }
        let scale = Self.referenceWidth / currentWidth
        referenceDrawing = canvasView.drawing.transformed(using: CGAffineTransform(scaleX: scale, y: scale))
        updateContentSize()
        onDrawingChange?(referenceDrawing.dataRepresentation())
    }
}
