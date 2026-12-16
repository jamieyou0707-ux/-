import Foundation
import SwiftData

/// 과목 (국어, 수학 ...). 과목을 지우면 그 안의 문제도 함께 지워집니다.
@Model
final class Subject {
    var name: String
    var colorHex: String
    var sortOrder: Int
    var createdAt: Date

    @Relationship(deleteRule: .cascade, inverse: \Problem.subject)
    var problems: [Problem] = []

    init(name: String, colorHex: String, sortOrder: Int) {
        self.name = name
        self.colorHex = colorHex
        self.sortOrder = sortOrder
        self.createdAt = .now
    }
}

extension Subject {
    static let palette = ["#E8590C", "#1C7ED6", "#2F9E44", "#AE3EC9", "#F08C00", "#0CA678", "#E64980", "#495057"]

    static let defaultNames = ["국어", "수학", "영어", "과학", "사회"]

    /// 처음 실행할 때 기본 과목을 만들어 둡니다.
    @MainActor
    static func seedDefaultsIfNeeded(in context: ModelContext) {
        let count = (try? context.fetchCount(FetchDescriptor<Subject>())) ?? 0
        guard count == 0 else { return }
        for (index, name) in defaultNames.enumerated() {
            context.insert(Subject(name: name, colorHex: palette[index % palette.count], sortOrder: index))
        }
    }
}
