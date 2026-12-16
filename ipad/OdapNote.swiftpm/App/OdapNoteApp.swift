import SwiftUI
import SwiftData

@main
struct OdapNoteApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }
        .modelContainer(for: [Subject.self, Problem.self])
    }
}
