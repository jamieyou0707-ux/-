import SwiftUI
import SwiftData
import PencilKit

/// 문제 사진 위에 애플펜슬로 풀이를 쓰는 화면
struct SolveView: View {
    @Bindable var problem: Problem

    @Environment(\.modelContext) private var context
    @Query(sort: \Subject.sortOrder) private var subjects: [Subject]

    @State private var allowsFingerDrawing = !UIPencilInteraction.prefersPencilOnlyDrawing
    @State private var showingInfo = false
    @State private var confirmingClear = false

    var body: some View {
        SolveCanvas(
            imageData: problem.imageData,
            drawingData: $problem.drawingData,
            allowsFingerDrawing: allowsFingerDrawing
        )
        .ignoresSafeArea(edges: .bottom)
        .navigationTitle(problem.subject?.name ?? "미분류")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .principal) {
                Picker("결과", selection: $problem.result) {
                    ForEach(SolveResult.allCases) { result in
                        Text(result.label).tag(result)
                    }
                }
                .pickerStyle(.segmented)
                .frame(width: 240)
            }
            ToolbarItemGroup(placement: .primaryAction) {
                Toggle(isOn: $allowsFingerDrawing) {
                    Label("손가락으로 쓰기", systemImage: "hand.draw")
                }
                .toggleStyle(.button)

                Button {
                    confirmingClear = true
                } label: {
                    Label("다시 풀기", systemImage: "arrow.counterclockwise")
                }

                Button {
                    showingInfo = true
                } label: {
                    Label("정보", systemImage: "info.circle")
                }
                .popover(isPresented: $showingInfo) {
                    ProblemInfoForm(problem: problem, subjects: subjects)
                        .frame(minWidth: 360, minHeight: 420)
                }
            }
        }
        .confirmationDialog("풀이를 지우고 다시 풀까요?", isPresented: $confirmingClear, titleVisibility: .visible) {
            Button("풀이 지우기", role: .destructive) {
                problem.drawingData = Data()
                problem.result = .unsolved
            }
        }
        .onChange(of: problem.drawingData) {
            problem.updatedAt = .now
        }
        .onDisappear {
            try? context.save()
        }
    }
}

private struct ProblemInfoForm: View {
    @Bindable var problem: Problem
    let subjects: [Subject]

    var body: some View {
        Form {
            Section("분류") {
                Picker("과목", selection: $problem.subject) {
                    Text("미분류").tag(Subject?.none)
                    ForEach(subjects) { subject in
                        Text(subject.name).tag(Optional(subject))
                    }
                }
                TextField("단원", text: $problem.unit)
            }
            Section("메모") {
                TextEditor(text: $problem.memo)
                    .frame(minHeight: 140)
            }
            Section {
                LabeledContent("등록일", value: problem.createdAt.formatted(date: .abbreviated, time: .shortened))
            }
        }
    }
}
