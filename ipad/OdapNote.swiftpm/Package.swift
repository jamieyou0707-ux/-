// swift-tools-version: 5.9

// iPad 전용 오답노트 앱 (Xcode 또는 iPad의 Swift Playgrounds에서 바로 열 수 있는 App Playground 형식)

import PackageDescription
import AppleProductTypes

let package = Package(
    name: "OdapNote",
    platforms: [
        .iOS("17.0")
    ],
    products: [
        .iOSApplication(
            name: "OdapNote",
            targets: ["AppModule"],
            bundleIdentifier: "com.example.odapnote",
            teamIdentifier: "",
            displayVersion: "0.1",
            bundleVersion: "1",
            appIcon: .placeholder(icon: .pencil),
            accentColor: .presetColor(.orange),
            supportedDeviceFamilies: [
                .pad
            ],
            supportedInterfaceOrientations: [
                .portrait,
                .portraitUpsideDown,
                .landscapeRight,
                .landscapeLeft
            ],
            capabilities: [
                .camera(purposeString: "틀린 문제를 사진으로 찍어 오답노트에 저장합니다.")
            ]
        )
    ],
    targets: [
        .executableTarget(
            name: "AppModule",
            path: "."
        )
    ]
)
