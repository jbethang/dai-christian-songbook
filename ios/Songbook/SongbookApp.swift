import SwiftUI
import UIKit

@main
struct SongbookApp: App {
    var body: some Scene {
        WindowGroup {
            SongbookScreen()
        }
    }
}

struct SongbookScreen: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> SongbookController {
        SongbookController()
    }
    func updateUIViewController(_ uiViewController: SongbookController, context: Context) {}
}
