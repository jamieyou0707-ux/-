import SwiftUI
import SwiftData
import PhotosUI

/// 문제 사진을 카메라나 앨범에서 가져와 과목을 정하고 저장합니다.
struct AddProblemView: View {
    let initialSubject: Subject?
    var onSaved: (Problem) -> Void

    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Query(sort: \Subject.sortOrder) private var subjects: [Subject]

    @State private var image: UIImage?
    @State private var photoItem: PhotosPickerItem?
    @State private var showingCamera = false
    @State private var subject: Subject?
    @State private var unit = ""

    private var cameraAvailable: Bool { UIImagePickerController.isSourceTypeAvailable(.camera) }

    var body: some View {
        NavigationStack {
            Form {
                Section("문제 사진") {
                    if let image {
                        Image(uiImage: image)
                            .resizable()
                            .scaledToFit()
                            .frame(maxHeight: 360)
                            .frame(maxWidth: .infinity)
                        Button("오른쪽으로 90° 돌리기", systemImage: "rotate.right") {
                            self.image = ImageUtils.rotatedRight(image)
                        }
                    }
                    HStack(spacing: 12) {
                        Button {
                            showingCamera = true
                        } label: {
                            Label("카메라로 찍기", systemImage: "camera")
                                .frame(maxWidth: .infinity)
                        }
                        .disabled(!cameraAvailable)

                        PhotosPicker(selection: $photoItem, matching: .images) {
                            Label("앨범에서 고르기", systemImage: "photo.on.rectangle")
                                .frame(maxWidth: .infinity)
                        }
                    }
                    .buttonStyle(.bordered)
                }

                Section("분류") {
                    Picker("과목", selection: $subject) {
                        Text("미분류").tag(Subject?.none)
                        ForEach(subjects) { subject in
                            Text(subject.name).tag(Optional(subject))
                        }
                    }
                    TextField("단원 (선택)", text: $unit)
                }
            }
            .navigationTitle("문제 등록")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("취소") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("저장하고 풀기", action: save)
                        .disabled(image == nil)
                }
            }
            .onAppear { subject = initialSubject }
            .onChange(of: photoItem) { _, item in
                guard let item else { return }
                Task {
                    if let data = try? await item.loadTransferable(type: Data.self),
                       let picked = UIImage(data: data) {
                        image = picked
                    }
                }
            }
            .fullScreenCover(isPresented: $showingCamera) {
                CameraPicker(image: $image)
                    .ignoresSafeArea()
            }
        }
    }

    private func save() {
        guard let image else { return }
        let problem = Problem(
            imageData: ImageUtils.jpegData(image, maxDimension: 2048),
            thumbnailData: ImageUtils.jpegData(image, maxDimension: 480, quality: 0.7),
            unit: unit.trimmingCharacters(in: .whitespacesAndNewlines)
        )
        context.insert(problem)
        problem.subject = subject
        dismiss()
        onSaved(problem)
    }
}

/// UIKit 카메라를 SwiftUI에서 쓰기 위한 래퍼
struct CameraPicker: UIViewControllerRepresentable {
    @Binding var image: UIImage?
    @Environment(\.dismiss) private var dismiss

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ uiViewController: UIImagePickerController, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator(parent: self) }

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let parent: CameraPicker
        init(parent: CameraPicker) { self.parent = parent }

        func imagePickerController(_ picker: UIImagePickerController,
                                   didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            if let picked = info[.originalImage] as? UIImage {
                parent.image = picked
            }
            parent.dismiss()
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            parent.dismiss()
        }
    }
}
