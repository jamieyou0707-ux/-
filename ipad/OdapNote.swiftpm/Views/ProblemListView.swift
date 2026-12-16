import SwiftUI
import SwiftData

/// 선택한 과목의 문제를 격자로 보여줍니다. + 버튼으로 새 문제를 등록합니다.
struct ProblemListView: View {
    let filter: SubjectFilter
    let subjects: [Subject]

    @Environment(\.modelContext) private var context
    @Query(sort: \Problem.createdAt, order: .reverse) private var allProblems: [Problem]

    @State private var path: [Problem] = []
    @State private var resultFilter: SolveResult?
    @State private var showingAdd = false

    private var currentSubject: Subject? {
        guard case .subject(let id) = filter else { return nil }
        return subjects.first { $0.persistentModelID == id }
    }

    private var title: String {
        switch filter {
        case .all: "전체"
        case .unclassified: "미분류"
        case .subject: currentSubject?.name ?? "과목"
        }
    }

    private var problems: [Problem] {
        allProblems.filter { problem in
            let subjectMatches: Bool
            switch filter {
            case .all: subjectMatches = true
            case .unclassified: subjectMatches = problem.subject == nil
            case .subject(let id): subjectMatches = problem.subject?.persistentModelID == id
            }
            return subjectMatches && (resultFilter == nil || problem.result == resultFilter)
        }
    }

    private let columns = [GridItem(.adaptive(minimum: 220), spacing: 16)]

    var body: some View {
        NavigationStack(path: $path) {
            ScrollView {
                if problems.isEmpty {
                    ContentUnavailableView(
                        "문제가 없어요",
                        systemImage: "photo.on.rectangle.angled",
                        description: Text("오른쪽 위 + 버튼으로 틀린 문제 사진을 등록하세요.")
                    )
                    .padding(.top, 80)
                } else {
                    LazyVGrid(columns: columns, spacing: 16) {
                        ForEach(problems) { problem in
                            NavigationLink(value: problem) {
                                ProblemCell(problem: problem, showsSubject: filter == .all)
                            }
                            .buttonStyle(.plain)
                            .contextMenu {
                                Button("삭제", systemImage: "trash", role: .destructive) {
                                    context.delete(problem)
                                }
                            }
                        }
                    }
                    .padding()
                }
            }
            .navigationTitle(title)
            .navigationDestination(for: Problem.self) { problem in
                SolveView(problem: problem)
            }
            .toolbar {
                ToolbarItem(placement: .principal) {
                    Picker("결과", selection: $resultFilter) {
                        Text("전체").tag(SolveResult?.none)
                        ForEach(SolveResult.allCases) { result in
                            Text(result.label).tag(Optional(result))
                        }
                    }
                    .pickerStyle(.segmented)
                    .frame(width: 320)
                }
                ToolbarItem(placement: .primaryAction) {
                    Button {
                        showingAdd = true
                    } label: {
                        Label("문제 등록", systemImage: "plus")
                    }
                }
            }
            .sheet(isPresented: $showingAdd) {
                AddProblemView(initialSubject: currentSubject) { problem in
                    // 등록하자마자 풀이 화면으로 이동
                    path.append(problem)
                }
            }
        }
    }
}

struct ProblemCell: View {
    let problem: Problem
    let showsSubject: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Group {
                if let image = UIImage(data: problem.thumbnailData) {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFill()
                } else {
                    Color.secondary.opacity(0.1)
                }
            }
            .frame(height: 160)
            .frame(maxWidth: .infinity)
            .clipShape(RoundedRectangle(cornerRadius: 10))

            HStack(spacing: 6) {
                Image(systemName: problem.result.symbol)
                    .foregroundStyle(problem.result == .wrong ? .red : problem.result == .correct ? .green : .secondary)
                if showsSubject, let subject = problem.subject {
                    Text(subject.name)
                        .font(.caption.bold())
                        .foregroundStyle(Color(hex: subject.colorHex))
                }
                if !problem.unit.isEmpty {
                    Text(problem.unit).font(.caption).lineLimit(1)
                }
                Spacer()
                Text(problem.createdAt, format: .dateTime.month().day())
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
        }
        .padding(10)
        .background(.background.secondary, in: RoundedRectangle(cornerRadius: 14))
    }
}
