import Foundation
import SwiftData

enum SolveResult: String, CaseIterable, Identifiable {
    case unsolved, wrong, correct

    var id: String { rawValue }

    var label: String {
        switch self {
        case .unsolved: "미풀이"
        case .wrong: "틀림"
        case .correct: "맞음"
        }
    }

    var symbol: String {
        switch self {
        case .unsolved: "circle.dashed"
        case .wrong: "xmark.circle.fill"
        case .correct: "checkmark.circle.fill"
        }
    }
}

/// 오답 문제 하나: 문제 사진 + 그 위에 쓴 펜 풀이(PencilKit) + 분류 정보.
@Model
final class Problem {
    var createdAt: Date
    var updatedAt: Date

    /// 문제 사진 (JPEG). 용량이 커서 DB 밖 파일로 저장됩니다.
    @Attribute(.externalStorage) var imageData: Data
    /// 목록에 보여줄 작은 썸네일 (JPEG)
    var thumbnailData: Data
    /// PKDrawing.dataRepresentation(). 화면 폭이 달라도 맞도록 기준 폭(1000pt) 좌표로 저장합니다.
    var drawingData: Data

    var resultRaw: String
    var unit: String
    var memo: String

    var subject: Subject?

    var result: SolveResult {
        get { SolveResult(rawValue: resultRaw) ?? .unsolved }
        set { resultRaw = newValue.rawValue }
    }

    init(imageData: Data, thumbnailData: Data, unit: String = "") {
        self.createdAt = .now
        self.updatedAt = .now
        self.imageData = imageData
        self.thumbnailData = thumbnailData
        self.drawingData = Data()
        self.resultRaw = SolveResult.unsolved.rawValue
        self.unit = unit
        self.memo = ""
    }
}
