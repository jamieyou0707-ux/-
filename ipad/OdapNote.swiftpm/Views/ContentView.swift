import SwiftUI
import SwiftData

enum SubjectFilter: Hashable {
    case all
    case unclassified
    case subject(PersistentIdentifier)
}

/// 왼쪽: 과목 목록, 오른쪽: 선택한 과목의 오답 문제들 (iPad 분할 화면)
struct ContentView: View {
    @Environment(\.modelContext) private var context
    @Query(sort: \Subject.sortOrder) private var subjects: [Subject]

    @State private var selection: SubjectFilter? = .all
    @State private var showingNewSubject = false
    @State private var newSubjectName = ""
    @State private var subjectToDelete: Subject?

    var body: some View {
        NavigationSplitView {
            List(selection: $selection) {
                Section {
                    NavigationLink(value: SubjectFilter.all) {
                        Label("전체", systemImage: "tray.full")
                    }
                    NavigationLink(value: SubjectFilter.unclassified) {
                        Label("미분류", systemImage: "questionmark.folder")
                    }
                }
                Section("과목") {
                    ForEach(subjects) { subject in
                        NavigationLink(value: SubjectFilter.subject(subject.persistentModelID)) {
                            HStack {
                                Circle()
                                    .fill(Color(hex: subject.colorHex))
                                    .frame(width: 10, height: 10)
                                Text(subject.name)
                                Spacer()
                                Text("\(subject.problems.count)")
                                    .foregroundStyle(.secondary)
                                    .monospacedDigit()
                            }
                        }
                        .swipeActions {
                            Button("삭제", role: .destructive) { subjectToDelete = subject }
                        }
                    }
                    .onMove(perform: moveSubjects)
                }
            }
            .navigationTitle("오답노트")
            .toolbar {
                ToolbarItem {
                    Button {
                        showingNewSubject = true
                    } label: {
                        Label("과목 추가", systemImage: "folder.badge.plus")
                    }
                }
                ToolbarItem(placement: .topBarLeading) {
                    EditButton()
                }
            }
            .alert("새 과목", isPresented: $showingNewSubject) {
                TextField("과목 이름", text: $newSubjectName)
                Button("추가", action: addSubject)
                Button("취소", role: .cancel) { newSubjectName = "" }
            }
            .confirmationDialog(
                "‘\(subjectToDelete?.name ?? "")’ 과목을 지울까요?",
                isPresented: Binding(get: { subjectToDelete != nil }, set: { if !$0 { subjectToDelete = nil } }),
                titleVisibility: .visible
            ) {
                Button("과목과 문제 \(subjectToDelete?.problems.count ?? 0)개 삭제", role: .destructive) {
                    if let subject = subjectToDelete {
                        if selection == .subject(subject.persistentModelID) { selection = .all }
                        context.delete(subject)
                    }
                    subjectToDelete = nil
                }
            }
        } detail: {
            ProblemListView(filter: selection ?? .all, subjects: subjects)
                .id(selection)
        }
        .task {
            Subject.seedDefaultsIfNeeded(in: context)
        }
    }

    private func addSubject() {
        let name = newSubjectName.trimmingCharacters(in: .whitespacesAndNewlines)
        newSubjectName = ""
        guard !name.isEmpty else { return }
        let order = (subjects.map(\.sortOrder).max() ?? -1) + 1
        context.insert(Subject(name: name, colorHex: Subject.palette[order % Subject.palette.count], sortOrder: order))
    }

    private func moveSubjects(from source: IndexSet, to destination: Int) {
        var reordered = subjects
        reordered.move(fromOffsets: source, toOffset: destination)
        for (index, subject) in reordered.enumerated() {
            subject.sortOrder = index
        }
    }
}
